// Publish a small atlas and the exact AIR boxes for the interactive viewer.
import { readFile, writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readSff } from '../../../src/exporters/mugen/sff.ts';
import { sprite } from '../fight/sprites.mjs';
import { attacks } from './moves.mjs';
for (const [side, id] of ['sol', 'tide'].entries()) {
  const base = 'out/ikemen/chars/renzo_' + id + '/renzo_' + id;
  const hero = await sprite({ bank: 'c', side, index: 49 });
  await writeFile('docs/' + id + '.webp', hero.tex.toBuffer('image/webp', 96));
  const { sprites } = readSff(await readFile(base + '.sff'));
  const air = await readFile(base + '.air', 'utf8');
  const actions = attacks(side).map(({ id, name, damage, button }) => ({
    id,
    name,
    damage,
    button,
    frames: [],
  }));
  const keys = new Map();
  let current,
    boxes = [];
  for (const line of air.split('\n')) {
    if (line.startsWith('[Begin')) current = actions.find((a) => a.id === Number(line.match(/\d+/)[0]));
    if (!current) continue;
    if (line.startsWith(' Clsn'))
      boxes.push([Number(line[5]), ...line.split('=')[1].split(',').map(Number)]);
    if (!/^\d/.test(line)) continue;
    const [g, i] = line.split(',').map(Number);
    const key = g + ',' + i;
    if (!keys.has(key))
      keys.set(
        key,
        sprites.find((s) => s.group === g && s.image === i),
      );
    current.frames.push({ key, boxes });
    boxes = [];
  }
  let left = 0,
    top = 0,
    row = 0;
  const tiles = {};
  for (const [key, s] of keys) {
    if (left + s.w > 3600) {
      top += row;
      left = row = 0;
    }
    tiles[key] = [left, top, s.w, s.h, s.axisX, s.axisY];
    left += s.w + 2;
    row = Math.max(row, s.h + 2);
  }
  const sheet = createCanvas(3600, top + row),
    ctx = sheet.getContext('2d');
  for (const [key, s] of keys) {
    const [x, y] = tiles[key];
    ctx.drawImage(await loadImage(s.data), x, y);
  }
  await writeFile('docs/' + id + '-moves.webp', sheet.toBuffer('image/webp', 92));
  await writeFile('docs/' + id + '.json', JSON.stringify({ tiles, actions }));
}
