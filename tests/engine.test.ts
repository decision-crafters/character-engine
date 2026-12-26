import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { checkAssets, validateAnimSpec } from 'animspec';
import { createDocument, serialize, parseDocument, validate } from '@openbone/core';
import { rig, reparent } from '../src/rig.ts';
import { pack } from '../src/pack.ts';
import { plan, pngName } from '../src/render.ts';

test('Renzo layers keep their order and bind to the intended bones', async () => {
  const { doc, report } = await rig('examples/renzo/character.json');
  const d = parseDocument(Buffer.from(serialize(doc)));
  assert.deepEqual(validate(d), []);
  assert.equal(report.slots, 24);
  assert(report.maxDrift < 0.01);
  assert.equal(Object.keys(report.parents).length, 7);
  const boneId = (id: string) => d.skeleton.slots.find((s) => s.id === 's_' + id)!.bone;
  for (const [child, parent] of Object.entries(report.parents)) {
    assert.equal(d.skeleton.bones.find((b) => b.id === boneId(child))?.parent, boneId(parent));
  }
  assert.deepEqual(plan(d).indices, [0]);
});

test('an unrelated two-part drawing can use the same importer', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'layers-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const layer = createCanvas(24, 24);
  layer.getContext('2d').fillRect(0, 0, 24, 24);
  await writeFile(join(dir, 'block.png'), layer.toBuffer('image/png'));
  const file = join(dir, 'character.json');
  const layers = ['head', 'torso'].map((name, i) => ({
    name,
    id: name,
    x: 17,
    y: 10 + 20 * i,
    file: 'block.png',
  }));
  const save = () =>
    writeFile(
      file,
      JSON.stringify({
        name: 'Blocks',
        width: 60,
        height: 70,
        density: 1,
        layers,
        parents: { head: 'torso' },
      }),
    );
  await save();
  const { doc, report } = await rig(file);
  assert(report.warnings.some((w) => w.includes('block.png is fully opaque')));
  assert(!report.warnings.some((w) => w.includes('One layer')));
  assert.equal(doc.skeleton.slots.length, 2);
  layers[1].id = 'head';
  await save();
  await assert.rejects(rig(file), /duplicate layer/);
});

test('reject cyclic and unknown parents before binding', () => {
  const empty = {
    root: 'root',
    slots: [],
    ik: [],
    warnings: [],
    parts: [],
    bones: ['a', 'b'].map((name) => ({
      name,
      parent: 'root',
      x: 0,
      y: 0,
      rotation: 0,
      length: 2,
      slot: 's_' + name,
    })),
  };
  assert.throws(() => reparent(structuredClone(empty), { a: 'b', b: 'a' }), /Cyclic/);
  assert.throws(() => reparent(empty, { a: 'unknown' }), /Unknown/);
});

test('capture includes the first tick and excludes the repeated loop endpoint', () => {
  const d = createDocument('Probe', { fps: 60 });
  d.animations.push({ id: 'a', name: 'wave', duration: 1.5, events: [], timelines: [] });
  const seq = plan(d);
  assert.equal(seq.indices.length, 90);
  assert.equal(seq.indices.at(-1), 89);
  assert.deepEqual(plan(d, { frame: 30 }).indices, [30]);
  assert.throws(() => plan(d, { frame: 90 }), /outside/);
  assert.throws(() => plan(d, { clip: 'jab' }), /Unknown/);
  assert.throws(() => plan(d, { scale: 0 }), /scale/);
});
test('reject remote textures', () => {
  const d = createDocument('Example');
  d.images.push({
    id: 'external',
    name: 'bad',
    width: 1,
    height: 1,
    src: 'https://example.org/image.png',
  });
  assert.throws(() => plan(d), /embedded/);
});
test('AnimSpec accepts the sheet, duration and digest, and rejects wrong bytes', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sheet-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(
    join(dir, 'sequence.json'),
    JSON.stringify({
      name: 'Test',
      indices: [0, 1, 2],
      scale: 2,
      width: 32,
      height: 32,
      fps: 20,
      frames: 3,
    }),
  );
  const c = createCanvas(32, 32),
    ctx = c.getContext('2d');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['red', 'lime', 'blue'][i];
    ctx.fillRect(0, 0, 32, 32);
    await writeFile(join(dir, pngName(i)), c.toBuffer('image/png'));
  }
  await assert.rejects(pack(dir, dir, '../asset'), /asset id/);
  const p = (await pack(dir, dir, 'test')).parts.test;
  const bytes = await readFile(join(dir, p.file));
  const image = await loadImage(bytes);
  assert.equal(image.width, 32);
  ctx.drawImage(image, 0, 0);
  assert.deepEqual(Array.from(ctx.getImageData(4, 20, 1, 1).data), [0, 0, 255, 255]);
  const spec = {
    assets: { test: p },
    layers: [
      {
        type: 'image',
        asset: 'test',
        sheetRows: p.rows,
        sheetCols: p.cols,
        frames: p.count,
        fps: p.fps,
      },
    ],
  };
  const valid = validateAnimSpec(spec);
  assert(valid.valid && valid.spec?.layers[0].frames === 3);
  assert(checkAssets(spec, { test: bytes }).ok);
  assert(!checkAssets(spec, { test: Buffer.from('wrong') }).ok);
});

test('a single transparent cutout stays usable with a motion warning', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'one-part-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const img = createCanvas(24, 24);
  img.getContext('2d').fillRect(2, 2, 20, 20);
  await writeFile(join(dir, 'torso.png'), img.toBuffer('image/png'));
  const file = join(dir, 'character.json');
  await writeFile(
    file,
    JSON.stringify({
      name: 'Solo',
      width: 48,
      height: 48,
      density: 1,
      layers: [{ id: 'torso', name: 'torso', x: 12, y: 12, file: 'torso.png' }],
    }),
  );
  const { report } = await rig(file);
  assert(report.warnings.some((w) => w.includes('One layer')));
  assert(!report.warnings.some((w) => w.includes('fully opaque')));
});
