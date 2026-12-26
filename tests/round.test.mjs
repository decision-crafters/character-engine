import test from 'node:test';
import assert from 'node:assert/strict';
import { actor, clock, duration, health, hits, shots } from '../examples/renzo/fight/round.mjs';

test('both fighters use valid poses, remain on stage and face each other', () => {
  for (let tick = 0; tick < duration; tick++) {
    const left = actor(tick, 0),
      right = actor(tick, 1);
    assert(left.x < right.x && left.dir === 1 && right.dir === -1);
    for (const a of [left, right]) {
      assert(Number.isInteger(a.index) && a.index >= 0 && a.index < (a.bank === 'r' ? 181 : 324));
      assert(a.x >= 300 && a.x <= 1620 && a.lift >= 0);
    }
  }
});
test('each impact holds its own simulation tick and damage is applied once', () => {
  assert.equal(clock.length, duration + hits.reduce((sum, h) => sum + h.stop, 0));
  for (const h of hits) {
    assert.equal(clock.indexOf(h.tick), h.frame);
    assert.equal(clock.lastIndexOf(h.tick), h.frame + h.stop);
    assert.equal(health(h.tick - 1, 1 - h.side) - health(h.tick, 1 - h.side), h.damage);
    assert.equal(health(h.tick - 1, h.side), health(h.tick, h.side));
  }
});
test('projectiles meet in one clash, the final uppercut alone ends the round', () => {
  const clash = hits.find((h) => h.name === 'Clash');
  const projectiles = shots.filter((s) => s.end === clash.tick);
  assert.deepEqual(
    projectiles.map((s) => s.side),
    [0, 1],
  );
  assert.equal(projectiles[0].to, projectiles[1].to);
  const ko = hits.at(-1);
  assert.equal(ko.name, 'Solar rise');
  assert(health(ko.tick - 1, 1) > 0);
  assert.equal(health(ko.tick, 1), 0);
  assert(health(duration - 1, 0) > 0);
  assert(actor(duration - 1, 0).index >= 151);
  assert(actor(duration - 1, 1).index >= 143 && actor(duration - 1, 1).index <= 150);
});
