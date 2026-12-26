// Optional integration. Only point this at a trusted Three-Fighter checkout.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { OpenBoneInstance } from '@openbone/runtime';
import { parseDocument } from '@openbone/core';
import { render, pngName } from '../../src/render.ts';

if (!process.argv[2]) throw Error('Usage: npm run fighter -- /path/to/three-fighter');
const repo = path.resolve(process.argv[2]);
const dep = (f) => import(pathToFileURL(path.join(repo, f)).href);
const { buildPalette, cropIdx, quantize } = await dep('scripts/lib.mjs');
const { encodeIndexedPng } = await dep('vendor/fightforge/png.ts');
const dir = 'out/fighter',
  source = 'out/sequence',
  clip = 'out/renzo/jab.obone';
const seq = JSON.parse(fs.readFileSync(source + '/sequence.json'));
if (seq.indices.length !== 90 || seq.fps !== 60 || seq.clip !== 'Lead jab')
  throw Error('Run npm run demo first');
const load = (i) => fs.readFileSync(path.join(source, pngName(i)));
await render(clip, dir + '/repeat', { frame: 0, scale: seq.scale });
const deterministic = fs.readFileSync(dir + '/repeat/' + pngName(0)).equals(load(0));
if (!deterministic) throw Error('Frame 0 did not reproduce. Rebuild the demo.');
const instance = new OpenBoneInstance(parseDocument(fs.readFileSync(clip)));
instance.play(seq.clip, false);
const w = 320,
  h = 240,
  axis = [144, 219],
  scale = 0.46;
const frames = [];
fs.mkdirSync(dir + '/frames', { recursive: true });
for (const i of seq.indices) {
  instance.advance(i === 0 ? 0 : 1 / 60);
  const ctx = createCanvas(w, h).getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    await loadImage(load(i)),
    axis[0] - 201 * scale,
    axis[1] - 385 * scale,
    508 * scale,
    392 * scale,
  );
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let j = 3; j < data.length; j += 4) data[j] = data[j] >= 128 ? 255 : 0;
  // Coordinates relative to the common ground axis. The inset removes transparent borders.
  const items = instance.drawList();
  function bounds(id, inset) {
    const v = items.find((t) => t.image.id === 'tex_' + id).vertices;
    const x = [],
      y = [];
    for (let j = 0; j < v.length; j += 2) {
      x.push(v[j] * scale);
      y.push((-189 - v[j + 1]) * scale);
    }
    return [
      Math.min(...x) + inset,
      Math.min(...y) + inset,
      Math.max(...x) - inset,
      Math.max(...y) - inset,
    ].map(Math.round);
  }
  const boxes = {
    c1: i >= 28 && i <= 35 ? [bounds('fistLeft', 3)] : [],
    c2: [bounds('head', 5), bounds('chest', 5), bounds('trouserLeft', 9), bounds('trouserRight', 9)],
  };
  frames.push({ data, w, h, boxes });
}
const palette = buildPalette(
  frames.filter((f, i) => i % 10 === 0),
  127,
);
const manifest = { ikemen: { scale: 0.59 }, axis, frame: [w, h], palette, moves: [] };
for (const group of [0, 200]) {
  const move = { group, name: group ? 'Lead jab' : 'Guard', deterministic, loop: !group, frames: [] };
  if (group) move.active = [28, 35];
  for (const [i, f] of (group ? frames : frames.slice(0, 1)).entries()) {
    const crop = cropIdx(quantize(f, palette), w, h),
      { x0, y0, idx } = crop;
    const sprite = 'frames/' + group + '_' + i + '.png';
    const padding = { top: y0, left: x0, right: w - x0 - crop.w, bottom: h - y0 - crop.h };
    const clipped = Math.min(...Object.values(padding)) <= 0;
    fs.writeFileSync(dir + '/' + sprite, encodeIndexedPng(crop.w, crop.h, idx, palette));
    move.frames.push({
      image: i,
      tick: i,
      sprite,
      size: [crop.w, crop.h],
      axis: [axis[0] - x0, axis[1] - y0],
      padding,
      clipped,
      boxes: f.boxes,
    });
  }
  move.ticks = move.frames.length;
  manifest.moves.push(move);
}
fs.writeFileSync(dir + '/frames.json', JSON.stringify(manifest, null, 2));
const run = (name, ...args) =>
  execFileSync(process.execPath, [path.join(repo, 'scripts', name + '.mjs'), '--render', dir, ...args], {
    stdio: 'inherit',
  });
run('pack', '--out', 'out/chars', '--name', 'renzo');
run('check', '--char', 'out/chars/renzo');
