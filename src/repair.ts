import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadImage } from '@napi-rs/canvas';
import { parseDocument, type OpenBoneDocument } from '@openbone/core';
import { plan } from './render.ts';

const usage = `npm run repair -- extract INPUT.obone NEW_FOLDER
npm run repair -- apply INPUT.obone FOLDER NEW.obone NAME [NAME ...]`;
const prefix = 'data:image/png;base64,';
const exclusive = { flag: 'wx' };

async function source(input: string) {
  const bytes = await readFile(input);
  // Validate as the renderer does. Use the original JSON for edits because
  // OpenBone normalizes older documents and may add unrelated defaults.
  plan(parseDocument(bytes));
  const doc: OpenBoneDocument = JSON.parse(bytes.toString('utf8'));
  const seen = new Set<string>();
  const images = doc.images.map(({ name, width, height }) => {
    if (
      !/^[a-z0-9_-]+$/i.test(name) ||
      seen.has(name.toLowerCase()) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)
    )
      throw Error('Unsafe or duplicate layer name: ' + name);
    seen.add(name.toLowerCase());
    return { name, width, height };
  });
  const digest = createHash('sha256').update(bytes).digest('hex');
  return { doc, manifest: { digest, images } };
}

export async function extract(input: string, dir: string) {
  const { doc, manifest } = await source(input);
  await mkdir(dir);
  for (const image of doc.images) {
    await writeFile(
      join(dir, image.name + '.png'),
      Buffer.from(image.src.slice(prefix.length), 'base64'),
      exclusive,
    );
  }
  await writeFile(join(dir, 'source.json'), JSON.stringify(manifest, null, 2), exclusive);
  return manifest.images.length;
}

export async function apply(input: string, dir: string, output: string, names: string[]) {
  if (!names.length || new Set(names).size !== names.length) throw Error('Select distinct layer names');
  const { doc, manifest } = await source(input);
  const saved = JSON.parse(await readFile(join(dir, 'source.json'), 'utf8'));
  if (saved.digest !== manifest.digest)
    throw Error('Source changed since extraction. Review edits against the current build.');
  for (const name of names) {
    const image = doc.images.find((i) => i.name === name);
    if (!image) throw Error('Unknown layer: ' + name);
    const png = await readFile(join(dir, name + '.png'));
    if (
      png.length < 33 ||
      png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      png.toString('ascii', 12, 16) !== 'IHDR' ||
      png[24] !== 8 ||
      png[25] !== 6
    )
      throw Error('Export as an 8-bit RGBA PNG: ' + name);
    if (png.readUInt32BE(16) !== image.width || png.readUInt32BE(20) !== image.height)
      throw Error('Keep the original canvas size for ' + name);
    const decoded = await loadImage(png);
    if (decoded.width !== image.width || decoded.height !== image.height)
      throw Error('Could not decode at the expected size: ' + name);
    image.src = prefix + png.toString('base64');
  }
  await writeFile(output, JSON.stringify(doc), exclusive);
}

if (import.meta.main) {
  const [, , action, input, dir, output, ...names] = process.argv;
  if (action === '--help') console.log(usage);
  else if (action === 'extract' && input && dir && !output)
    console.log('Extracted', await extract(input, dir), 'layers to', dir);
  else if (action === 'apply' && input && dir && output && names.length) {
    await apply(input, dir, output, names);
    console.log('Wrote', output, 'with selected layers:', names.join(', '));
  } else {
    console.error(usage);
    process.exitCode = 1;
  }
}
