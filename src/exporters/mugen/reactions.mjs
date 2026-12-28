// Upgrade an existing Character Engine RGBA SFF with a reviewed set of rig renders.
// Only the flat, single-palette, non-linked format used by the illustrated kits is accepted.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readSff, writeSff } from './sff.ts';
import { checkRequired, completeSprites, poses } from './standard.ts';

function rgba(png) {
  if (
    png.length < 33 ||
    png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    png[24] !== 8 ||
    png[25] !== 6
  )
    throw Error('Expected an 8-bit RGBA PNG');
  return { w: png.readUInt32BE(16), h: png.readUInt32BE(20) };
}

export async function addReactions(input, manifest, output) {
  const buf = await readFile(input);
  if (
    buf.length < 68 ||
    buf[15] !== 2 ||
    buf.readUInt32LE(40) > 500000 ||
    buf.readUInt32LE(36) + 28 * buf.readUInt32LE(40) > buf.length ||
    buf.readUInt32LE(48) !== 1 ||
    buf.readUInt32LE(44) + 16 > buf.length
  )
    throw Error('Expected Character Engine SFF v2 with one palette');
  const { sprites: source, pals } = readSff(buf);
  const header = buf.readUInt32LE(44);
  const start = buf.readUInt32LE(52) + buf.readUInt32LE(header + 8);
  const pal = pals[0];
  if (
    !source.length ||
    !pal.n ||
    pal.n > 256 ||
    start + pal.n * 4 > buf.length ||
    buf.readUInt32LE(header + 12) !== pal.n * 4
  )
    throw Error('Unsupported SFF palette');
  // Older RGBA exports carry an unused zero-filled palette. Normalize it on output.
  const emptyPalette = buf.subarray(start, start + 4 * pal.n).every((v) => v === 0);
  const colors = Array.from({ length: pal.n }, (_, i) => {
    const off = start + i * 4;
    if (buf[off + 3] !== (i ? 255 : 0) && !emptyPalette) throw Error('Unsupported palette alpha');
    return [...buf.subarray(off, off + 3)];
  });
  const sprites = source.map(({ data, ...s }) => {
    const { w, h } = rgba(data);
    if (s.format !== 12 || s.depth !== 32 || s.pal !== 0 || s.w !== w || s.h !== h)
      throw Error('Expected unlinked Character Engine RGBA sprites');
    return { ...s, png: data };
  });
  const entries = JSON.parse(await readFile(manifest, 'utf8'));
  const existing = new Set(sprites.map((s) => [s.group, s.image].join()));
  for (const { group, image } of poses) {
    const id = [group, image].join();
    const spec = entries[id];
    if (existing.has(id)) {
      if (spec?.file) throw Error('Refusing to replace existing sprite ' + id);
      continue;
    }
    if (
      !spec ||
      typeof spec.file !== 'string' ||
      !/^[a-z0-9_-]+\.png$/i.test(spec.file) ||
      !Array.isArray(spec.axis) ||
      spec.axis.length !== 2 ||
      !spec.axis.every((n) => Number.isInteger(n) && n >= -32768 && n <= 32767)
    )
      throw Error('Expected local PNG filename and axis for ' + id);
    const png = await readFile(resolve(dirname(manifest), spec.file));
    sprites.push({
      group,
      image,
      format: 12,
      pal: 0,
      axisX: spec.axis[0],
      axisY: spec.axis[1],
      png,
      ...rgba(png),
    });
  }
  sprites.push(...completeSprites(sprites, entries));
  const out = writeSff(sprites, [{ ...pal, colors }]);
  const decoded = readSff(out).sprites;
  if (
    checkRequired(decoded).length ||
    decoded.length !== sprites.length ||
    decoded.some(
      (s, i) =>
        !s.data.equals(sprites[i].png) || s.axisX !== sprites[i].axisX || s.axisY !== sprites[i].axisY,
    )
  )
    throw Error('Reaction round trip failed');
  await writeFile(output, out, { flag: 'wx' });
  return { original: source.length, added: decoded.length - source.length, total: decoded.length };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.length !== 5)
    throw Error('Usage: npm run mugen:reactions -- input.sff poses.json new.sff');
  console.log(await addReactions(...process.argv.slice(2)));
}
