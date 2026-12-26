// A compact two-cel energy projectile. Keep the effect on a separate SFF
// group so its collision and lifetime continue independently of the caster.
import { encodeIndexedPng, type RGB } from './png.ts';

export function projectileSprites(group: number, palette: RGB[]) {
  function closest(rgb: RGB) {
    const distance = (c: RGB) => c.reduce((sum, v, i) => sum + (rgb[i] - v) ** 2, 0);
    return palette.reduce((best, c, i) => (i && distance(c) < distance(palette[best]) ? i : best), 1);
  }
  const [ink, blue, cyan, light] = (
    [
      [12, 15, 54],
      [23, 78, 255],
      [63, 242, 255],
      [244, 255, 255],
    ] as RGB[]
  ).map(closest);
  const w = 68,
    h = 42,
    axisX = 46,
    axisY = 21;
  return [0, 1].map((image) => {
    const pixels = new Uint8Array(w * h);
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        const x = col - axisX,
          y = row - axisY;
        const radius = Math.hypot(x, y) + 1.6 * Math.sin(7 * Math.atan2(y, x) + image * Math.PI);
        const tail = Math.abs(y) + Math.max(0, -x) * 0.48 + 4 * Math.sin(y * 0.83 + image * Math.PI);
        const d = x < 0 ? Math.min(radius, tail) : radius;
        pixels[row * w + col] = d < 7 ? light : d < 11 ? cyan : d < 16 ? blue : d < 18 ? ink : 0;
      }
    return { group, image, axisX, axisY, w, h, png: encodeIndexedPng(w, h, pixels, palette), pal: 0 };
  });
}
