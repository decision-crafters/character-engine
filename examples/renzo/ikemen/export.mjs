import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { scale } from '../fight/round.mjs';
import { sprite } from '../fight/sprites.mjs';
import { motion } from '../combo.mjs';
import { moves, common } from './moves.mjs';
import { states, commands } from './states.mjs';

if (!process.argv[2]) throw Error('Pass the path of a trusted three-fighter checkout');
const dep = (path) => import(pathToFileURL(resolve(process.argv[2], path)).href);
const { buildPalette, quantize } = await dep('scripts/lib.mjs');
const { encodeIndexedPng } = await dep('vendor/fightforge/png.ts');
const { writeSff, readSff } = await dep('vendor/fightforge/sff.ts');
const { poses } = JSON.parse(await readFile('out/combo/motion.json'));
const round = Math.round;
function frame(canvas, x, y, group, image) {
  const { width: w, height: h } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 128 ? 255 : 0;
  return { w, h, data, axisX: round(x), axisY: round(y), group, image };
}
async function character(side, n) {
  const { tex, dx, dy } = await sprite({ side, bank: n < 0 ? 'r' : 'c', index: Math.abs(n) });
  const c = createCanvas(Math.ceil(tex.width / 2), Math.ceil(tex.height / 2));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(tex, 0, 0, c.width, c.height);
  const y = -dy / scale - (n >= 187 && n <= 223 ? motion(n).air : 0);
  return frame(c, -dx / scale, y, n < 0 ? 11 : 10, Math.abs(n));
}
function orb(side, i) {
  const c = createCanvas(148, 100),
    g = c.getContext('2d');
  const colors = side ? ['#144884', '#00cfee', '#98ffff'] : ['#a62822', '#ff7128', '#ffdc57'];
  for (let j = 0; j < 6; j++) {
    const y = 21 + j * 11;
    g.fillStyle = colors[j % 2];
    g.beginPath();
    g.moveTo(8 + 15 * Math.sin(j + i), y);
    g.lineTo(99, y - 9);
    g.lineTo(99, y + 8);
    g.fill();
  }
  for (let j = 0; j < 4; j++) {
    g.fillStyle = colors[j] || '#ffffec';
    g.beginPath();
    g.arc(99, 50, 48 - j * 9 - (i % 2) * 2, 0, Math.PI * 2);
    g.fill();
  }
  return frame(c, 99, 50, 1001, i);
}
async function portrait(side, size, id) {
  const { tex, dx, dy } = await sprite({ side, bank: 'c', index: 0 });
  const c = createCanvas(size, size);
  c.getContext('2d').drawImage(
    tex,
    2 * (49 - dx / scale - 49),
    2 * (-273 - dy / scale - 46),
    190,
    190,
    0,
    0,
    size,
    size,
  );
  return frame(c, 0, 0, 9000, id);
}
function boxes(k, list) {
  return list.length
    ? [
        'Clsn' + k + ': ' + list.length,
        ...list.map((v, i) => ' Clsn' + k + '[' + i + '] = ' + v.map(round).join(', ')),
      ]
    : [];
}
function cel(n, tick, move, delay) {
  const m = n < 0 ? null : motion(n);
  const shift = m ? (m.left.x + m.right.x) / 2 : 0;
  const y = m ? m.y + m.air : 0;
  const hurt =
    n <= -125
      ? [[-173, -113, 185, -2]]
      : [
          [8, -328 + y, 85, -227 + y],
          [-60, -261 + y, 76, -152 + y],
          [-95, -161 + y, 108, -8],
        ];
  const attack = [];
  if (move?.active && tick >= move.active[0] && tick <= move.active[1]) {
    const [u, v] = poses[n][move.right ? 'fistRight' : 'fistLeft'];
    const x = u - 235 - shift,
      h = v - 517 + m.air;
    attack.push([x - (move.id === 1200 ? 110 : 76), h - 30, x + 34, h + 33]);
  }
  return [
    ...boxes(2, hurt),
    ...boxes(1, attack),
    [n < 0 ? 11 : 10, Math.abs(n), 0, 0, delay].join(', '),
  ];
}
function air() {
  const lines = [];
  for (const [id, keys] of common) {
    lines.push('[Begin Action ' + id + ']');
    keys.forEach((n, i) =>
      lines.push(
        ...cel(
          n,
          i,
          null,
          [180, 181, 182, 183, 5110, 5150].includes(id) && i === keys.length - 1 ? -1 : 2,
        ),
      ),
    );
  }
  for (const move of moves) {
    lines.push('[Begin Action ' + move.id + ']');
    move.frames.forEach((n, i) => lines.push(...cel(n, i, move, i === move.frames.length - 1 ? -1 : 1)));
  }
  lines.push('[Begin Action 1001]');
  for (let j = 0; j < 4; j++)
    lines.push(
      ...boxes(1, [[-34, -35, 39, 35]]),
      ...boxes(2, [[-34, -35, 39, 35]]),
      '1001,' + j + ',0,0,2',
    );
  return lines.join('\n') + '\n';
}
for (const side of [0, 1]) {
  const name = side ? 'renzo_tide' : 'renzo_sol',
    display = side ? 'Renzo Tide' : 'Renzo Sol';
  const dir = 'out/ikemen/chars/' + name;
  await mkdir(dir, { recursive: true });
  const keys = new Set([...common.values(), ...moves.map((m) => m.frames)].flat());
  const all = [];
  for (const k of keys) all.push(await character(side, k));
  const effects = [0, 1, 2, 3].map((i) => orb(side, i));
  const colors = buildPalette([all[0], all[14], effects[0]], 223);
  all.push(...effects, await portrait(side, 25, 0), await portrait(side, 120, 1));
  const sprites = all.map(({ data, ...s }) => ({
    ...s,
    pal: 0,
    png: encodeIndexedPng(s.w, s.h, quantize({ ...s, data }, colors), colors),
  }));
  const file = writeSff(sprites, [{ group: 1, item: 1, colors }]);
  const index = readSff(file).sprites;
  const ids = new Set(index.map((s) => s.group + ',' + s.image));
  assert.equal(ids.size, sprites.length);
  const animation = air();
  for (const ref of animation.matchAll(/^(\d+),\s*(\d+),/gm)) assert(ids.has(ref[1] + ',' + ref[2]));
  const def = `[Info]
name = "${name}"
displayname = "${display}"
author = "Decision Crafters"
mugenversion = 1.0
localcoord = 320,240
pal.defaults = 1

[Files]
cmd = ${name}.cmd
cns = ${name}.cns
st = ${name}.cns
stcommon = common1.cns
sprite = ${name}.sff
anim = ${name}.air
`;
  for (const [ext, bytes] of Object.entries({
    def,
    sff: file,
    air: animation,
    cns: states(side),
    cmd: commands(side),
  }))
    await writeFile(dir + '/' + name + '.' + ext, bytes);
  console.log(name, ids.size, 'sprites,', common.size + moves.length + 1, 'actions');
}
