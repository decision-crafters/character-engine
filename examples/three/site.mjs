// Read final indexed sprites so comic ink and padded axes match the playable pack.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { fromFrames } from '../../src/exporters/mugen/frames.ts';
import { readSff } from '../../src/exporters/mugen/sff.ts';
import { roster } from './roster.mjs';

await mkdir('docs/three', { recursive: true });
for (const id of roster) {
  const base = 'out/three/' + id;
  const { fighter } = await fromFrames(base + '/frames.json');
  const { sprites } = readSff(await readFile('out/three/chars/tf_' + id + '/tf_' + id + '.sff'));
  const dest = 'docs/three/' + id;
  const tiles = {};
  let left = 0,
    top = 0,
    row = 0;
  for (const s of sprites) {
    if (s.group === 9000) continue;
    if (left + s.w > 2048) {
      top += row;
      left = row = 0;
    }
    tiles[s.group + ',' + s.image] = [left, top, s.w, s.h, s.axisX, s.axisY];
    left += s.w + 2;
    row = Math.max(row, s.h + 2);
  }
  const sheet = createCanvas(2048, top + row),
    ctx = sheet.getContext('2d');
  for (const s of sprites) {
    if (s.group === 9000) continue;
    const img = await loadImage(s.data);
    const [x, y] = tiles[s.group + ',' + s.image];
    ctx.drawImage(img, x, y);
    if (s.group === 0 && s.image === 0) await writeFile(dest + '.png', s.data);
  }
  function cel(c, x = 0, y = 0) {
    return {
      key: c.group + ',' + c.image,
      x,
      y,
      boxes: [...c.hurt.map((b) => [2, ...b]), ...c.hit.map((b) => [1, ...b])],
    };
  }
  const actions = [
    ...fighter.moves,
    { id: 0, name: 'idle', damage: '—' },
    { id: 20, name: 'walk', damage: '—' },
  ].map(({ id, name, damage, button, shot }) => {
    const frames = fighter.actions.get(id).map((c, i) => {
      const frame = cel(c);
      if (shot && i >= shot.tick) {
        const t = i - shot.tick,
          seq = fighter.actions.get(shot.action);
        frame.projectile = cel(
          seq[Math.floor(t / seq[0].ticks) % seq.length],
          Math.round((shot.x + t * shot.speed) / fighter.scale),
          Math.round(shot.y / fighter.scale),
        );
      }
      return frame;
    });
    const parts = frames.flatMap((f) => (f.projectile ? [f, f.projectile] : [f]));
    const bounds = parts.map(({ key, x, y }) => {
      const [, , w, , a, b] = tiles[key];
      return [x - a, x - a + w, b - y];
    });
    const min = Math.min(...bounds.map((b) => b[0])),
      max = Math.max(...bounds.map((b) => b[1]));
    const zoom = Math.min(2, 380 / Math.max(...bounds.map((b) => b[2])), 580 / (max - min));
    const origin = Math.round(310 - ((min + max) * zoom) / 2);
    return {
      name: name.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      button,
      damage,
      frames,
      origin,
      zoom,
    };
  });
  await writeFile(dest + '-moves.png', sheet.toBuffer('image/png'));
  await writeFile(dest + '.json', JSON.stringify({ tiles, actions }));
}
