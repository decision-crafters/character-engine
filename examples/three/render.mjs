import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { encodeIndexedPng } from '../../src/exporters/mugen/png.ts';
import { selected } from './roster.mjs';
import { validateMove, chainBones, sampleMove } from './renderer/motion.mjs';
import { boxesFor } from './renderer/collision.mjs';
const root = 'examples/three';
const names = selected();
const bundle = await build({
  entryPoints: [root + '/renderer/capture.js'],
  bundle: true,
  format: 'iife',
  write: false,
});
const executablePath =
  process.env.CHROMIUM || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
const browser = await chromium.launch({
  executablePath,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const name of names) {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 500));
    });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const dir = root + '/fighters/' + name;
    const character = JSON.parse(await readFile(dir + '/character.json', 'utf8'));
    const model = await readFile(resolve(dir, character.model), 'base64');
    const { cfg, palette, info } = await page.evaluate(
      ([c, m]) => window.setup(c, m),
      [character, model],
    );
    assert.deepEqual(info.character.warnings, []);
    const out = 'out/three/' + name;
    await mkdir(out + '/frames', { recursive: true });
    const manifest = {
      character: { name, style: character.style },
      ikemen: { scale: character.ikemen.scale, portrait: 'portrait.png' },
      palette,
      moves: [],
    };
    const capture = (pose) => page.evaluate((p) => window.capture(p), pose);
    for (const file of (await readdir(dir + '/moves')).filter((f) => f.endsWith('.json')).sort()) {
      const move = JSON.parse(await readFile(dir + '/moves/' + file, 'utf8'));
      const { errs, warns } = validateMove(move, file, chainBones(character));
      assert.deepEqual(errs, []);
      if (warns.length) console.warn(warns);
      const { group, action, launch, projectile, loop, damage } = move;
      const frames = [];
      const samples = sampleMove(move);
      let first;
      for (const { pose, tick } of samples) {
        const frame = await capture(pose);
        if (tick === 0) first = frame.bytes;
        const { x0, y0, w, h, bones } = frame;
        const pixels = Buffer.from(frame.bytes, 'base64');
        const sprite = 'frames/' + group + '_' + tick + '.png';
        await writeFile(out + '/' + sprite, encodeIndexedPng(w, h, pixels, palette));
        if (group === 0 && tick === 0) {
          const [dx, dy, size] = character.ikemen.portrait;
          const [hx, hy] = bones.head.screen;
          const portrait = Uint8Array.from({ length: 625 }, (_, i) => {
            const x = Math.floor(hx + dx + (((i % 25) - 12) * size) / 25) - x0;
            const y = Math.floor(hy + dy + ((Math.floor(i / 25) - 12) * size) / 25) - y0;
            return x >= 0 && x < w && y >= 0 && y < h ? pixels[y * w + x] : 0;
          });
          assert(portrait.some(Boolean), 'Empty portrait');
          await writeFile(out + '/portrait.png', encodeIndexedPng(25, 25, portrait, palette));
        }
        const [x, y] = bones.handl.screen;
        frames.push({
          image: tick,
          sprite,
          axis: [cfg.axisX - x0, cfg.groundY - y0],
          size: [w, h],
          boxes: boxesFor(character, cfg, move, { ...frame, tick }),
          bones: { handl: [Math.round(x - cfg.axisX), Math.round(y - cfg.groundY)] },
        });
      }
      assert.equal(
        (await capture(samples[0].pose)).bytes,
        first,
        'Pose depends on previously rendered frames',
      );
      manifest.moves.push({ name: move.name, group, action, launch, projectile, loop, damage, frames });
      console.log(name, move.name, frames.length);
    }
    assert.deepEqual(errors, []);
    await writeFile(out + '/frames.json', JSON.stringify(manifest));
    await page.close();
  }
} finally {
  await browser.close();
}
