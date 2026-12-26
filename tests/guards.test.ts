import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseDocument, serialize, setupWorld, validate } from '@openbone/core';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { rig, type Character } from '../src/rig.ts';

for (const id of ['bennu', 'kaia', 'anvil', 'lotus', 'sable']) {
  test(
    id + ' guard binds its artwork to authored joints and moves each hand independently',
    async () => {
      const path = 'examples/' + id + '/character.json';
      const cfg: Character = JSON.parse(await readFile(path, 'utf8'));
      const { doc, report } = await rig(path);
      assert.deepEqual(report.warnings, []);
      assert.equal(report.bones, cfg.layers.length);
      assert.equal(report.ik, 0);
      assert(report.maxDrift < 0.01);
      const guard = parseDocument(Buffer.from(serialize(doc)));
      assert.deepEqual(validate(guard), []);
      const bone = (id: string) => {
        const slot = guard.skeleton.slots.find((s) => s.id === 's_' + id)!;
        return guard.skeleton.bones.find((b) => b.id === slot.bone)!;
      };
      const world = setupWorld(guard);
      for (const layer of cfg.layers) {
        const b = bone(layer.id),
          [x, y, endX, endY] = layer.bone!,
          m = world.get(b.id)!;
        assert(Math.hypot(m.x + cfg.width / 2 - x, cfg.height / 2 - m.y - y) < 0.01);
        assert(
          Math.hypot(
            m.x + m.a * b.length + cfg.width / 2 - endX,
            cfg.height / 2 - m.c * b.length - m.y - endY,
          ) < 0.01,
        );
        const parent = cfg.parents?.[layer.id];
        if (parent) assert.equal(b.parent, bone(parent).id);
      }
      for (const side of ['Left', 'Right']) {
        const forearm = bone('wrap' + side);
        forearm.rotation += 10;
        const moved = setupWorld(guard);
        const hand = bone('fist' + side).id;
        const a = world.get(hand)!,
          b = moved.get(hand)!;
        assert(Math.hypot(a.x - b.x, a.y - b.y) > 2);
        for (const part of [
          'head',
          'bootLeft',
          'bootRight',
          side === 'Left' ? 'fistRight' : 'fistLeft',
        ]) {
          const key = bone(part).id;
          assert.deepEqual(moved.get(key), world.get(key));
        }
        forearm.rotation -= 10;
      }
    },
  );
}
test('explicit joints require complete, non-degenerate coordinates', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ce-joints-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'character.json');
  await writeFile(join(dir, 'part.png'), await readFile('examples/kaia/layers/head.png'));
  const part = { id: 'head', name: 'head', x: 0, y: 0, file: 'part.png' };
  for (const bone of [undefined, [0, 0, 2], [0, 0, 0, 0], [0, null, 0, 1]]) {
    const layers = [
      { ...part, bone },
      { ...part, id: 'torso', name: 'torso', y: 70, bone: [32, 120, 32, 70] },
    ];
    await writeFile(path, JSON.stringify({ name: 'Test', width: 150, height: 210, density: 1, layers }));
    await assert.rejects(rig(path), /bone/);
  }
});

test('the published guards and skeleton overlays match the illustrated sources', async () => {
  const html = await readFile('docs/index.html', 'utf8');
  for (const id of ['bennu', 'kaia', 'anvil', 'lotus', 'sable']) {
    const base = 'docs/guards/' + id;
    const cfg: Character = JSON.parse(await readFile('examples/' + id + '/character.json', 'utf8'));
    assert.match(
      html,
      new RegExp('data-side="' + id + '"[^>]*>\\s*<img [^>]*src="guards/' + id + '\\.png"'),
    );
    const guard = parseDocument(await readFile(base + '.obone'));
    assert.deepEqual(validate(guard), []);
    assert.equal(guard.name, cfg.name);
    assert.deepEqual(
      JSON.parse(await readFile(base + '.json', 'utf8')),
      cfg.layers.map((l) => l.bone),
    );
    const { width, height, density } = cfg;
    const ctx = createCanvas(width, height).getContext('2d');
    for (const layer of cfg.layers) {
      const bytes = await readFile('examples/' + id + '/' + layer.file);
      assert.equal(
        guard.images.find((i) => i.id === 'tex_' + layer.id)?.src,
        'data:image/png;base64,' + bytes.toString('base64'),
      );
      const img = await loadImage(bytes);
      ctx.drawImage(img, layer.x, layer.y, img.width / density, img.height / density);
    }
    const expected = ctx.getImageData(0, 0, width, height).data;
    ctx.clearRect(0, 0, width, height);
    const render = await loadImage(base + '.png');
    assert.deepEqual([render.width, render.height], [width, height]);
    ctx.drawImage(render, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    assert(
      pixels.every((v, i) => Math.abs(v - expected[i]) <= 1),
      id + ' has a stale guard render',
    );
  }
});
