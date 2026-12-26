import { createCanvas } from '@napi-rs/canvas';
import { scale } from '../fight/round.mjs';
import { sprite } from '../fight/sprites.mjs';
import { motion } from '../combo.mjs';
import { moves, common, attacks } from './moves.mjs';
import { collision } from './collision.mjs';
import { impactSounds } from '../fight/audio.mjs';
import { exportFighter } from '../../../src/exporters/mugen/index.ts';
import { buildPalette, quantize } from '../../../src/exporters/mugen/palette.ts';
import { encodeIndexedPng } from '../../../src/exporters/mugen/png.ts';
const grounds = new Map();
const round = Math.round;
function frame(canvas, x, y, group, image) {
  const { width: w, height: h } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 128 ? 255 : 0;
  return { w, h, data, axisX: round(x), axisY: round(y), group, image };
}
async function character(side, n) {
  const { tex, dx, dy, ground } = await sprite({
    side,
    bank: n < 0 ? 'r' : n >= 400 ? 's' : 'c',
    index: n >= 400 ? n - 400 : Math.abs(n),
  });
  grounds.set(n, ground);
  const c = createCanvas(Math.ceil(tex.width / 2), Math.ceil(tex.height / 2));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(tex, 0, 0, c.width, c.height);
  const y = -dy / scale - (n >= 187 && n <= 223 ? motion(n).air : 0);
  return frame(c, -dx / scale, y, n < 0 ? 11 : n >= 400 ? 12 : 10, Math.abs(n));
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

function cel(n, ticks, move, i) {
  return {
    group: n < 0 ? 11 : n >= 400 ? 12 : 10,
    image: Math.abs(n),
    ticks,
    ...collision(n, move, i, grounds.get(n)),
  };
}
function actions() {
  const actions = new Map();
  for (const [id, keys] of common) {
    const hold = [180, 181, 182, 183, 5110, 5150].includes(id);
    actions.set(
      id,
      keys.map((n, i) => cel(n, hold && i === keys.length - 1 ? -1 : 2)),
    );
  }
  for (const move of moves) {
    actions.set(
      move.id,
      move.frames.map((n, i) => cel(n, i === move.frames.length - 1 ? -1 : 1, move, i)),
    );
  }
  const orbBox = [[-34, -35, 39, 35]];
  actions.set(
    1001,
    Array.from({ length: 4 }, (_, image) => ({
      group: 1001,
      image,
      ticks: 2,
      hit: orbBox,
      hurt: orbBox,
    })),
  );
  return actions;
}

for (const side of [0, 1]) {
  const name = side ? 'renzo_tide' : 'renzo_sol',
    display = side ? 'Renzo Tide' : 'Renzo Sol';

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

  console.log(
    await exportFighter(
      {
        id: name,
        display,
        author: 'Decision Crafters',
        scale: 0.28,
        sprites,
        palette: colors,
        actions: actions(),
        moves: attacks(side),
        trail: side ? [0, 45, 75] : [85, 30, 0],
        sounds: impactSounds(),
      },
      'out/ikemen/chars',
    ),
  );
}
