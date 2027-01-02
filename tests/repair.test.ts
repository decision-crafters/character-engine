import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { createDocument } from '@openbone/core';
import { apply, extract } from '../src/repair.ts';

function png(color: string, size = 24) {
  const layer = createCanvas(size, 24);
  const ctx = layer.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(2, 3, 15, 17);
  return layer.toBuffer('image/png');
}

async function fixture(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'ce-repair-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const input = join(dir, 'fighter.obone'),
    work = join(dir, 'parts'),
    out = join(dir, 'fixed.obone');
  const doc = createDocument();
  doc.images = ['hand', 'wrist'].map((name) => ({
    name,
    id: 'tex_' + name,
    width: 24,
    height: 24,
    src: 'data:image/png;base64,' + png('red').toString('base64'),
  }));
  const json = JSON.stringify({ ...doc, customMetadata: { author: 'artist' } });
  await writeFile(input, json);
  return { input, work, out, json, doc };
}

test('repair changes only selected textures and preserves the original and extra metadata', async (t) => {
  const { input, work, out, json } = await fixture(t);
  assert.equal(await extract(input, work), 2);
  assert.deepEqual(await readFile(join(work, 'hand.png')), png('red'));
  await writeFile(join(work, 'hand.png'), png('blue'));
  await writeFile(join(work, 'wrist.png'), png('green'));
  await apply(input, work, out, ['hand']);
  const expected = JSON.parse(json);
  expected.images[0].src = 'data:image/png;base64,' + png('blue').toString('base64');
  assert.deepEqual(JSON.parse(await readFile(out, 'utf8')), expected);
  assert.equal(await readFile(input, 'utf8'), json);
  await assert.rejects(extract(input, work), /EEXIST/);
  await assert.rejects(apply(input, work, input, ['hand']), /EEXIST/);
  await assert.rejects(apply(input, work, out, ['wrist']), /EEXIST/);
});

test('repair rejects a stale source and does not write a partial fighter', async (t) => {
  const { input, work, out, json } = await fixture(t);
  await extract(input, work);
  await assert.rejects(apply(input, work, out, []), /distinct/);
  await assert.rejects(apply(input, work, out, ['hand', 'hand']), /distinct/);
  await assert.rejects(apply(input, work, out, ['hand', 'missing']), /Unknown layer/);
  await writeFile(join(work, 'wrist.png'), png('red', 12));
  await assert.rejects(apply(input, work, out, ['hand', 'wrist']), /canvas size/);
  await writeFile(join(work, 'wrist.png'), 'not png');
  await assert.rejects(apply(input, work, out, ['wrist']), /RGBA PNG/);
  await writeFile(input, json + '\n');
  await assert.rejects(apply(input, work, out, ['hand']), /Source changed/);
  await assert.rejects(readFile(out), /ENOENT/);
});

test('repair prevents unsafe file names and case collisions before extraction', async (t) => {
  const { input, work, doc } = await fixture(t);
  for (const name of ['../escape', 'HAND', 'CON']) {
    doc.images[1].name = name;
    await writeFile(input, JSON.stringify(doc));
    await assert.rejects(extract(input, work), /Unsafe or duplicate/);
  }
});
