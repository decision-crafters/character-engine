// Render the setup pose of a layered fighter with the standard Character Engine API.
import { mkdir, writeFile } from 'node:fs/promises';
import { serialize } from '@openbone/core';
import { rig } from '../src/rig.ts';
import { render } from '../src/render.ts';

const roster = ['bennu', 'kaia', 'anvil', 'lotus', 'sable'];
const names = process.argv.slice(2);
for (const name of names.length ? names : roster) {
  if (!roster.includes(name)) throw Error('Choose a fighter from ' + roster.join(', '));
  const dir = 'out/guards/' + name;
  const { doc, report } = await rig('examples/' + name + '/character.json');
  await mkdir(dir, { recursive: true });
  await writeFile(dir + '/guard.obone', serialize(doc));
  await writeFile(dir + '/rig.json', JSON.stringify(report, null, 2));
  console.log(doc.name, report.slots, 'layers', report.warnings);
  await render(dir + '/guard.obone', dir, { frame: 0 });
}
