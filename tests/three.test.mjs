import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { roster } from '../examples/three/roster.mjs';
import { validateMove, sampleMove, chainBones } from '../examples/three/renderer/motion.mjs';

test('Three.js source poses match the Move Lab actions and collision data', async () => {
  let total = 0,
    attacks = 0;
  const read = async (path) => JSON.parse(await readFile(path, 'utf8'));
  for (const id of roster) {
    const root = 'examples/three/fighters/' + id;
    const cfg = await read(root + '/character.json');
    await access(resolve(root, cfg.model));
    const { actions, tiles } = await read('docs/three/' + id + '.json');
    const files = await readdir(root + '/moves');
    assert.equal(actions.length, files.length);
    for (const file of files) {
      const move = await read(root + '/moves/' + file);
      assert.deepEqual(validateMove(move, file, chainBones(cfg)).errs, []);
      const frames = actions.find((a) => a.frames[0].key === move.group + ',0').frames;
      assert.equal(frames.length, sampleMove(move).length);
      total += frames.length;
      for (const frame of frames) {
        assert(tiles[frame.key]);
        assert(frame.boxes.some((b) => b[0] === 2));
      }
      if (move.group >= 200) {
        attacks++;
        if (move.projectile) {
          const f = frames[move.projectile.tick];
          assert(tiles[f.projectile.key]);
          assert(f.projectile.boxes.some((b) => b[0] === 1));
        } else assert(frames.some((f) => f.boxes.some((b) => b[0] === 1)));
      }
    }
  }
  assert.equal(total, 564);
  assert.equal(attacks, 9);
});
