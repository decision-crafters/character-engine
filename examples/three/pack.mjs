import { readFile, writeFile } from 'node:fs/promises';
import { fromFrames } from '../../src/exporters/mugen/frames.ts';
import { exportFighter } from '../../src/exporters/mugen/index.ts';
import { comicSprites } from './renderer/comic.mjs';
import { selected, label } from './roster.mjs';

for (const id of selected()) {
  const root = 'out/three/' + id;
  const { fighter, placeholders } = await fromFrames(root + '/frames.json', 'tf_' + id);
  const { style } = JSON.parse(
    await readFile('examples/three/fighters/' + id + '/character.json', 'utf8'),
  );
  fighter.display = label(id);
  if (style === 'marvelVsCapcom') {
    const { palette, paint } = comicSprites(fighter.palette);
    fighter.sprites = fighter.sprites.map((s) => (s.group === 9000 ? s : paint(s)));
    fighter.palette = palette;
  }
  const result = await exportFighter(fighter, 'out/three/chars');
  const { moves, scale } = fighter;
  await writeFile(
    root + '/report.json',
    JSON.stringify({ ...result, scale, style, moves, placeholders }, null, 2) + '\n',
  );
  console.log(
    fighter.display,
    result.sprites,
    'sprites,',
    moves.map((m) => m.name).join(', '),
    '-',
    placeholders.length,
    'common actions use idle',
  );
}
