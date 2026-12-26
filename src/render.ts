import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { animationDuration, parseDocument, validate, type OpenBoneDocument } from '@openbone/core';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export type Options = { clip?: string; scale?: number; frame?: number };
export function plan(doc: OpenBoneDocument, opts: Options = {}) {
  const scale = opts.scale ?? 1;
  if (
    !Number.isInteger(scale) ||
    scale < 1 ||
    scale > 8 ||
    ![doc.width, doc.height].every((n) => Number.isInteger(n) && n > 0 && n * scale <= 8192)
  )
    throw Error('Use integer scale 1–8 and dimensions up to 8192px');
  if (doc.scripts?.length || doc.images.some((i) => !i.src.startsWith('data:image/png;base64,')))
    throw Error('Only script-free documents with embedded PNGs are supported');
  const problems = validate(doc).filter((i) => i.level === 'error');
  if (problems.length) throw Error(JSON.stringify(problems));
  const clip =
    opts.clip === undefined ? doc.animations[0] : doc.animations.find((a) => a.name === opts.clip);
  if (opts.clip !== undefined && !clip) throw Error('Unknown animation ' + opts.clip);
  if (!(doc.fps > 0 && doc.fps <= 240)) throw Error('Invalid document fps');
  const frames = clip ? Math.max(1, Math.ceil(animationDuration(clip) * doc.fps - 1e-7)) : 1;
  const frame = opts.frame;
  if (frame !== undefined && (!Number.isInteger(frame) || frame < 0 || frame >= frames))
    throw Error('Frame outside range 0–' + (frames - 1));
  return {
    name: doc.name,
    clip: clip?.name,
    fps: doc.fps,
    width: doc.width * scale,
    height: doc.height * scale,
    scale,
    frames,
    indices: frame === undefined ? Array.from({ length: frames }, (_, i) => i) : [frame],
  };
}
export type RenderPlan = ReturnType<typeof plan>;
export const pngName = (i: number) => String(i).padStart(4, '0') + '.png';
declare global {
  interface Window {
    engine: { setup: typeof import('./browser.ts').setup };
    capture: (frame: number) => string;
  }
}
export async function render(file: string, dir: string, opts: Options = {}) {
  const bytes = await readFile(file);
  const spec = plan(parseDocument(bytes), opts);
  const js = await build({
    entryPoints: [fileURLToPath(new URL('browser.ts', import.meta.url))],
    bundle: true,
    format: 'iife',
    globalName: 'engine',
    write: false,
  });
  const executablePath =
    process.env.CHROMIUM ||
    ['/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'].find((p) =>
      existsSync(p),
    );
  const browser = await chromium.launch({
    executablePath,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.route('**/*', (route) => route.abort());
    await page.addScriptTag({ content: js.outputFiles[0].text });
    await page.evaluate(
      async ({ text, scale, clip }) => {
        window.capture = await window.engine.setup(text, scale, clip);
      },
      { text: bytes.toString('utf8'), scale: spec.scale, clip: spec.clip },
    );
    await mkdir(dir, { recursive: true });
    for (const frame of spec.indices) {
      const data = await page.evaluate((i) => window.capture(i), frame);
      if (!data?.startsWith('iVBOR')) throw Error('Capture failed on frame ' + frame);
      await writeFile(path.join(dir, pngName(frame)), Buffer.from(data, 'base64'));
    }
    await writeFile(path.join(dir, 'sequence.json'), JSON.stringify(spec, null, 2));
    console.log('Saved', spec.indices.length, 'frame(s) to', dir);
    return spec;
  } finally {
    await browser.close();
  }
}
