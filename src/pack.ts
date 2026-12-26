import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pngName, type RenderPlan } from './render.ts';

// Keep each cell at the original artboard size. The render may be supersampled.
export async function pack(dir: string, out: string, id: string, anchor: [number, number] = [0.5, 1]) {
  if (!/^[a-z][a-z0-9-]{0,15}$/.test(id)) throw Error('Use a lowercase asset id (max 16 characters)');
  const seq: RenderPlan = JSON.parse(await readFile(path.join(dir, 'sequence.json'), 'utf8'));
  const { indices, scale, fps, name } = seq;
  if (!indices.length || !indices.every((i) => Number.isInteger(i) && i >= 0 && i < seq.frames))
    throw Error('Invalid sequence');
  const w = seq.width / scale,
    h = seq.height / scale;
  if (![w, h].every((i) => Number.isInteger(i) && i > 0 && i <= 8192)) throw Error('Invalid artboard');
  const count = indices.length;
  const cols = Math.min(
    Math.floor(8192 / w),
    Math.max(Math.ceil(count / Math.floor(8192 / h)), Math.ceil(Math.sqrt((count * h) / w))),
  );
  const rows = Math.ceil(count / cols);
  const width = w * cols,
    height = h * rows;
  if (height > 8192) throw Error('Sequence exceeds a single AnimSpec sheet');
  const sheet = createCanvas(width, height),
    ctx = sheet.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  for (const [index, frame] of indices.entries()) {
    const img = await loadImage(await readFile(path.join(dir, pngName(frame))));
    if (img.width !== seq.width || img.height !== seq.height)
      throw Error('Unexpected frame size at ' + frame);
    ctx.drawImage(img, (index % cols) * w, Math.floor(index / cols) * h, w, h);
  }
  const bytes = sheet.toBuffer('image/png'),
    sha256 = createHash('sha256').update(bytes).digest('hex');
  const file = id + '.png';
  const part = {
    file,
    sha256,
    width,
    height,
    cols,
    rows,
    count,
    cellWidth: w,
    cellHeight: h,
    fps,
    anchor,
    role: 'pose',
  };
  const manifest = {
    format: 'animspec-pack/1',
    kind: 'character',
    name,
    style: 'illustrated',
    design: seq.clip ?? name,
    parts: { [id]: part },
  };
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, file), bytes);
  await writeFile(path.join(out, 'pack.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}
