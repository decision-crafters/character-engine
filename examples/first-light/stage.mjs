import { writeFile } from 'node:fs/promises';
import { writeSff } from '../../src/exporters/mugen/sff.ts';
import { encodeIndexedPng } from '../../src/exporters/mugen/png.ts';
import { execFileSync } from 'node:child_process';
const w = 1280,
  h = 720;
const rgb = execFileSync(
  'convert',
  [process.argv[2], '-resize', w + 'x' + h + '!', '-depth', '8', '-colors', '255', 'rgb:-'],
  { maxBuffer: w * h * 4 },
);
const colors = [[0, 0, 0]],
  map = new Map(),
  idx = new Uint8Array(w * h);
for (let p = 0; p < w * h; p++) {
  const c = rgb.readUIntBE(3 * p, 3);
  if (!map.has(c)) {
    map.set(c, colors.length);
    colors.push([...rgb.subarray(3 * p, 3 * p + 3)]);
  }
  idx[p] = map.get(c);
}
console.log(colors.length);
if (colors.length > 256) throw Error('palette');
await writeFile(
  'kit/stages/shrine.sff',
  writeSff(
    [
      {
        group: 0,
        image: 0,
        w,
        h,
        axisX: 640,
        axisY: 0,
        pal: 0,
        png: encodeIndexedPng(w, h, idx, colors),
      },
    ],
    [{ group: 1, item: 1, colors }],
  ),
);
