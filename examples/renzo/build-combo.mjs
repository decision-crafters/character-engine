import { mkdir, writeFile } from 'node:fs/promises';
import { parseDocument, serialize } from '@openbone/core';
import { rig } from '../../src/rig.ts';
import { contactPose } from './contact.mjs';
import { leadJab } from './jab.mjs';
import { checkJab } from './check.mjs';
import { combo, motion, strikes } from './combo.mjs';

const { doc } = await rig('examples/renzo/character.json');
const saved = (model) => parseDocument(Buffer.from(serialize(model)));
const guard = saved(doc),
  hit = saved(contactPose(guard));
const model = leadJab(guard, hit, combo);
const checks = await checkJab(guard, hit, saved(model), { ...combo, motion });
console.log(checks.report);
await mkdir('out/combo', { recursive: true });
await writeFile('out/combo/renzo.obone', serialize(model));
await writeFile('out/combo/motion.json', JSON.stringify({ ...checks, strikes }, null, 2));
