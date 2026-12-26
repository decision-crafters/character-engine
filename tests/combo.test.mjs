import assert from 'node:assert/strict';
import test from 'node:test';
import { combo, motion, strikes } from '../examples/renzo/combo.mjs';

test('combo has two planted jabs, a rising finish and a closed loop', () => {
  assert.deepEqual(motion(0), motion(combo.frames));
  const [jab, cross, body, rise] = strikes.map((s) => s.tick);
  assert.equal(combo.jabTime(jab), 30);
  assert.equal(combo.jabTime(body), 30);
  assert.equal(motion(jab).left.lift, 0);
  assert.equal(motion(jab).right.lift, 0);
  assert.equal(motion(body).left.lift, 0);
  assert.equal(motion(cross).cross, 1);
  assert.equal(motion(body).body, 1);
  assert(motion(rise).air > 0);
  assert.equal(motion(rise).rise, 1);
});
test('neither foot slides between planted frames', () => {
  for (let i = 1; i <= combo.frames; i++) {
    for (const key of ['left', 'right']) {
      const a = motion(i - 1)[key],
        b = motion(i)[key];
      if (!a.lift && !b.lift) assert.equal(a.x, b.x, key + ' moved on frame ' + i);
    }
  }
});
