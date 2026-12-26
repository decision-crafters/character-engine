import type { RGB } from './png.ts';
interface Raster {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}
export function buildPalette(frames: Raster[], maxColors = 63): RGB[] {
  const px: RGB[] = [];
  for (const f of frames)
    for (let i = 0; i < f.data.length; i += 4)
      if (f.data[i + 3]) px.push([f.data[i], f.data[i + 1], f.data[i + 2]]);
  const uniq = new Map<number, number>();
  for (const p of px) {
    const k = (p[0] << 16) | (p[1] << 8) | p[2];
    uniq.set(k, (uniq.get(k) ?? 0) + 1);
  }
  if (uniq.size <= maxColors)
    return [
      [0, 0, 0],
      ...[...uniq.keys()].sort((a, b) => a - b).map((k): RGB => [k >> 16, (k >> 8) & 255, k & 255]),
    ];
  let boxes = [px];
  while (boxes.length < maxColors) {
    let bi = -1,
      bscore = -1,
      bch = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let c = 0; c < 3; c++) {
        let mn = 255,
          mx = 0;
        for (const p of b) {
          if (p[c] < mn) mn = p[c];
          if (p[c] > mx) mx = p[c];
        }
        const s = (mx - mn) * Math.log2(b.length + 1);
        if (s > bscore) {
          bscore = s;
          bi = i;
          bch = c;
        }
      }
    });
    if (bi < 0) break;
    const b = boxes[bi].slice().sort((p, q) => p[bch] - q[bch]);
    const mid = b.length >> 1;
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  const pal = boxes
    .filter((b) => b.length)
    .map(
      (b): RGB => [0, 1, 2].map((c) => Math.round(b.reduce((s, p) => s + p[c], 0) / b.length)) as RGB,
    );
  // force the outline colour into the palette
  pal[0] = [11, 7, 16];
  return [[0, 0, 0], ...pal];
}

export function quantize(frame: Raster, pal: RGB[]) {
  const { data, w, h } = frame;
  const idx = new Uint8Array(w * h);
  const cache = new Map<number, number>();
  for (let i = 0; i < w * h; i++) {
    if (!data[i * 4 + 3]) continue;
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2],
      key = (r << 16) | (g << 8) | b;
    let best = cache.get(key);
    if (best === undefined) {
      best = 1;
      let bd = Infinity;
      for (let k = 1; k < pal.length; k++) {
        const d = (r - pal[k][0]) ** 2 + (g - pal[k][1]) ** 2 + (b - pal[k][2]) ** 2;
        if (d < bd) {
          bd = d;
          best = k;
        }
      }
      cache.set(key, best);
    }
    idx[i] = best;
  }
  return idx;
}
