import { pack } from './pack.ts';
import { parseArgs } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { serialize } from '@openbone/core';
import { rig } from './rig.ts';
import { render } from './render.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    id: { type: 'string' },
    out: { type: 'string' },
    frame: { type: 'string' },
    clip: { type: 'string' },
    scale: { type: 'string' },
    game: { type: 'string' },
    preview: { type: 'boolean' },
    record: { type: 'boolean' },
    'strict-reactions': { type: 'boolean' },
    help: { type: 'boolean' },
  },
});
const [action, input] = positionals;
if (values.help || !input || positionals.length !== 2) {
  console.log(
    'npm run engine -- rig character.json [--out DIR]\nnpm run engine -- render character.obone [--clip NAME] [--scale N] [--frame N] [--out DIR]\nnpm run engine -- pack SEQUENCE_DIR [--id NAME] [--out DIR]\nnpm run engine -- mugen frames.json [--id NAME] [--out DIR] [--strict-reactions] [--game DIR] [--record] [--preview]',
  );
  if (!values.help) process.exitCode = 1;
} else if ((action === 'rig' || action === 'render') && path.extname(input).toLowerCase() === '.png') {
  console.error(
    'A PNG is artwork. Export one transparent PNG per moving part and list the files in character.json.\n' +
      'Run npm run engine -- rig character.json first, then npm run engine -- render out/rig/guard.obone.\n' +
      'See https://open-fighter-labs.github.io/character-engine/#artwork',
  );
  process.exitCode = 1;
} else if (action === 'rig') {
  const dir = values.out ?? 'out/rig';
  const { doc, report } = await rig(input);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'guard.obone'), serialize(doc));
  await writeFile(path.join(dir, 'rig.json'), JSON.stringify(report, null, 2));
  console.log(report);
} else if (action === 'render') {
  const numeric = (v?: string) => (v === undefined ? undefined : Number(v));
  await render(input, values.out ?? 'out/render', {
    frame: numeric(values.frame),
    scale: numeric(values.scale),
    clip: values.clip,
  });
} else if (action === 'pack') {
  await pack(input, values.out ?? 'out/animspec', values.id ?? 'character');
} else if (action === 'mugen') {
  const { fromFrames } = await import('./exporters/mugen/frames.ts');
  const { exportFighter } = await import('./exporters/mugen/index.ts');
  const { fighter, placeholders } = await fromFrames(input, values.id);
  if (placeholders.length) console.warn('Using idle placeholders for actions', placeholders.join(', '));
  const result = await exportFighter(
    fighter,
    values.out ?? 'out/ikemen/chars',
    values['strict-reactions'],
    { game: values.game, record: values.record, preview: values.preview },
  );
  if (result.reactions.approximations.length || result.reactions.estimatedAnchors.length)
    console.warn('Preview reaction sprites. Author the listed poses and anchors before release.');
  console.log(result);
} else throw Error('Expected rig, pack, render or mugen');
