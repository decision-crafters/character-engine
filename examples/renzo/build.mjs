import { mkdir, writeFile } from 'node:fs/promises';
import { parseDocument, serialize } from '@openbone/core';
import { rig } from '../../src/rig.ts';
import { contactPose } from './contact.mjs';
import { leadJab } from './jab.mjs';
import { checkJab } from './check.mjs';
const dir = 'out/renzo';
await mkdir(dir, { recursive: true });
const { doc, report } = await rig('examples/renzo/character.json');
async function save(name, model) {
  const bytes = serialize(model);
  await writeFile(dir + '/' + name + '.obone', bytes);
  return parseDocument(Buffer.from(bytes));
}
const guard = await save('guard', doc);
const hit = await save('contact', contactPose(guard));
const clip = await save('jab', leadJab(guard, hit));
const checks = await checkJab(guard, hit, clip);
console.log(report, checks.report);
await writeFile(dir + '/checks.json', JSON.stringify({ rig: report, ...checks }, null, 2));
