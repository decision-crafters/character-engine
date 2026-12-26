// Render the setup pose of a layered fighter with the standard Character Engine API.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { serialize } from '@openbone/core';
import { rig } from '../src/rig.ts';
import { render } from '../src/render.ts';

const roster = ['bennu', 'kaia', 'anvil', 'lotus', 'sable'];
const publish = process.argv[2] === '--publish';
const names = process.argv.slice(publish ? 3 : 2);
if (publish) await mkdir('docs/guards', { recursive: true });
for (const name of names.length ? names : roster) {
  if (!roster.includes(name)) throw Error('Choose a fighter from ' + roster.join(', '));
  const dir = 'out/guards/' + name;
  const manifest = 'examples/' + name + '/character.json';
  const { doc, report } = await rig(manifest);
  await mkdir(dir, { recursive: true });
  await writeFile(dir + '/guard.obone', serialize(doc));
  await writeFile(dir + '/rig.json', JSON.stringify(report, null, 2));
  console.log(doc.name, report.slots, 'layers', report.warnings);
  await render(dir + '/guard.obone', dir, { frame: 0 });
  if (publish) {
    const dest = 'docs/guards/' + name;
    const { layers } = JSON.parse(await readFile(manifest, 'utf8'));
    await copyFile(dir + '/0000.png', dest + '.png');
    await copyFile(dir + '/guard.obone', dest + '.obone');
    await writeFile(dest + '.json', JSON.stringify(layers.map(({ bone }) => bone)) + '\n');
  }
}
