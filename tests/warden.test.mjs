import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { readSff, writeSff } from '../src/exporters/mugen/sff.ts';
import { moves, validateWarden, buildWardenArt } from '../src/mechanics/warden-art.ts';
import { wardenStates } from '../src/mechanics/warden.ts';

test('the Warden adapter rejects incomplete, mislabeled and unsupported plans', () => {
  const rule = {
    support: 'ikemen-kit',
    moves: moves.map(({ id, input }) => ({
      id,
      input,
      phases: ['anticipation', 'active', 'recovery'].map((phase) => ({
        phase,
        fighterFrames: 4,
        effectFrames: 4,
      })),
    })),
  };
  const plan = {
    format: 'combat-mechanics/1',
    mode: 'custom',
    fighters: { warden: { rules: { gimmicks: rule } } },
  };
  validateWarden(plan);
  rule.moves[0].phases[2].effectFrames = 0;
  assert.throws(() => validateWarden(plan), /frame plan/);
  rule.moves.pop();
  assert.throws(() => validateWarden(plan), /Warden/);
  rule.support = 'design-only';
  assert.throws(() => validateWarden(plan), /Warden/);
});

test('three controls and independent cooldowns leave recovery open', () => {
  const states = wardenStates('[Statedef -3]', '[Statedef -1]');
  assert.equal(states.cns.match(/type = VarAdd/g).length, 3);
  assert.equal(states.cns.match(/Time >= 48/g).length, 3);
  assert.equal(states.cns.match(/type = HitDef/g).length, 2);
  assert.match(states.cns, /type = PosAdd/);
  assert.match(states.cns, /type = SuperPause/);
  for (const key of ['x', 'y', 'z'])
    assert.ok(states.cmd.includes('command = "holddown" && command = "' + key + '"'));
  assert.throws(() => wardenStates(states.cns, states.cmd), /slots/);
});

test('Warden adds 36 bodies and 36 effects, preserves hurt boxes and drops old attack boxes', async () => {
  const canvas = createCanvas(20, 22),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fe9';
  ctx.fillRect(4, 3, 8, 12);
  const png = await canvas.encode('png');
  const bytes = writeSff(
    [{ group: 10, image: 0, axisX: 10, axisY: 22, w: 20, h: 22, png, format: 12, pal: 0 }],
    [{ group: 1, item: 1, colors: Array(256).fill([0, 0, 0]) }],
  );
  const base =
    'Clsn2: 1\n Clsn2[0] = -10, -21, 10, 0\nClsn1: 1\n Clsn1[0] = 7, -12, 12, 1\n10, 0, 0, 0, 1\n';
  const air = moves.map((m) => '[Begin Action ' + m.action + ']\n' + base.repeat(64)).join('');
  const result = await buildWardenArt(bytes, air);
  assert.equal(result.frames.size, 72);
  const { sprites } = readSff(result.sff);
  assert.equal(sprites.length, 73);
  assert.equal(sprites[1].axisY, 22);
  assert.deepEqual(sprites[0].data, png);
  const extra = result.air.slice(air.length);
  assert.equal(extra.match(/Clsn2: 1/g).length, 36);
  assert.equal(extra.match(/Clsn1: 1/g).length, 8);
  assert.ok(!extra.includes('7, -12, 12, 1'));
  assert.equal(extra.match(/Begin Action/g).length, 6);
  assert.ok(result.frames.has('warden/borrowed-time/recovery/effect-04.png'));
  await assert.rejects(buildWardenArt(bytes, ''), /Missing pose/);
});
