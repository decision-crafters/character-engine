import { readFileSync } from 'node:fs';
import { checkRequired, requiredIds, throwIds } from '../src/exporters/mugen/standard.ts';

const data = readFileSync(process.argv[2]);
if (data.length < 68 || data.toString('ascii', 0, 12) !== 'ElecbyteSpr\0' || data[15] !== 2)
  throw Error('Expected an SFF v2 sprite file');
const offset = data.readUInt32LE(36),
  count = data.readUInt32LE(40);
if (!count || count > 500000 || offset < 68 || offset + 28 * count > data.length)
  throw Error('Invalid SFF directory');
const sprites = Array.from({ length: count }, (_, i) => ({
  group: data.readUInt16LE(offset + 28 * i),
  image: data.readUInt16LE(offset + 28 * i + 2),
}));
if (new Set(sprites.map((s) => [s.group, s.image].join())).size !== count)
  throw Error('Duplicate SFF key');
const missing = checkRequired(sprites);
console.log(
  JSON.stringify({
    required: requiredIds.length - missing.length,
    throw: throwIds.filter((id) => !missing.includes(id)).length,
    missing,
  }),
);
