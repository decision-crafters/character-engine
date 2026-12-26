import { loadImage, createCanvas } from '@napi-rs/canvas';
import { readFileSync } from 'node:fs';
import { pngName } from '../../../src/render.ts';
import { floor, scale, actor, clamp } from './round.mjs';
import { motion } from '../combo.mjs';
const { poses } = JSON.parse(readFileSync('out/combo/motion.json'));
const cache = new Map();
function palette(d, i) {
  const r = d[i],
    g = d[i + 1],
    b = d[i + 2];
  if (r > g * 1.65 && r > b * 1.55 && g < r * 0.35) {
    // red wraps to turquoise
    d[i] = r * 0.1;
    d[i + 1] = r * 0.9;
    d[i + 2] = r * 0.99;
  } else if (r > 180 && g > r * 0.76 && b > r * 0.53) {
    // canvas trousers to midnight
    d[i] = b * 0.23;
    d[i + 1] = b * 0.33;
    d[i + 2] = b * 0.58;
  } else if (b > r * 1.3 && b > g * 1.12 && b > 48) {
    // cobalt accents
    d[i] = r * 0.45;
    d[i + 1] = g * 0.77;
    d[i + 2] = b * 0.8;
  } else if (r > g * 1.22 && g > b * 1.15) {
    d[i] = r * 0.82;
    d[i + 1] = g * 0.78;
    d[i + 2] = b * 0.85;
  }
}
export async function sprite(a) {
  const { bank, index, side } = a,
    key = bank + index + '-' + side;
  if (cache.has(key)) return cache.get(key);
  const extra = bank === 'r',
    step = bank === 's';
  const img = await loadImage(
    (extra ? 'out/fight/reactions/' : step ? 'out/ikemen/footwork/' : 'out/combo/frames/') +
      pngName(index),
  );
  const w = img.width,
    h = img.height;
  const raw = createCanvas(w, h).getContext('2d');
  raw.drawImage(img, 0, 0);
  let x0 = w,
    x1 = 0,
    y0 = h,
    y1 = 0;
  const pixels = raw.getImageData(0, 0, w, h),
    d = pixels.data;
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      if (!d[i + 3]) continue;
      if (side) palette(d, i);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  if (x0 < 2 || x1 >= w - 2 || y0 < 2 || y1 >= h - 2 || x1 <= x0)
    throw Error('Invalid sprite bounds ' + key + ' ' + [x0, y0, x1, y1]);
  const tex = createCanvas(x1 - x0 + 1, y1 - y0 + 1);
  tex.getContext('2d').putImageData(pixels, -x0, -y0);
  const m = motion(index);
  const cx = extra ? 320 : step ? 235 : 235 + (m.left.x + m.right.x) / 2;
  const ground =
    extra && index >= 101 && index <= 150
      ? (y1 + 1) / 2 - 18 * clamp((index - 126) / 17)
      : extra
        ? 509
        : 517;
  const entry = { tex, ground, dx: (x0 / 2 - cx) * scale, dy: (y0 / 2 - ground) * scale };
  if (cache.size >= 110) cache.delete(cache.keys().next().value);
  cache.set(key, entry);
  return entry;
}
export function hand(t, s, which = 'Left') {
  const a = actor(t, s);
  if (a.bank !== 'c') return [a.x + a.dir * 90, floor - 286 - a.lift];
  const [x, y] = poses[a.index]['fist' + which];
  const { left, right } = motion(a.index);
  return [a.x + a.dir * (x - 235 - (left.x + right.x) / 2) * scale, floor + (y - 517) * scale - a.lift];
}
