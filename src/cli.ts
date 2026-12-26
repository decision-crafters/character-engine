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
    help: { type: 'boolean' },
  },
});
const [action, input] = positionals;
if (values.help || !input || positionals.length !== 2) {
  console.log(
    'npm run engine -- rig character.json [--out DIR]\nnpm run engine -- render character.obone [--clip NAME] [--scale N] [--frame N] [--out DIR]\nnpm run engine -- pack SEQUENCE_DIR [--id NAME] [--out DIR]',
  );
  if (!values.help) process.exitCode = 1;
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
} else throw Error('Expected rig, pack or render');
