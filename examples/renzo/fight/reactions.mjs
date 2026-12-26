// Extra poses for the round, all authored against the same OpenBone bind pose.
import { serialize, parseDocument, validate, multiply } from '@openbone/core';
import { rig } from '../../../src/rig.ts';
import { leadJab } from '../jab.mjs';
import { contactPose } from '../contact.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { render } from '../../../src/render.ts';
import assert from 'node:assert/strict';

function pose(f, { set, pivot }) {
  const ramp = (a, b) => {
    const t = Math.max(0, Math.min(1, (f - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const hit = ramp(0, 7) - ramp(10, 32);
  const focus = ramp(33, 45) - ramp(49, 64);
  const tuck = ramp(65, 79) - ramp(86, 100);
  const fall = f <= 150 ? ramp(101, 143) : 0;
  const win = ramp(151, 176);
  const dy = hit * 3 + focus * 19 + fall * 110 - win * 12;
  const hip = [185, 211 + dy];
  const angle = -24 * hit - 9 * focus + 6 * tuck - 88 * fall - 6 * win;
  const trunk = pivot(185, 211, ...hip, angle);
  const swing = (x, y, a) => pivot(x, y, x, y, a);
  const apply = (parts, m) => parts.forEach((n) => set(n, m));
  set('torso', trunk);
  const head = multiply(trunk, swing(235, 115, -16 * hit + 10 * focus + 8 * tuck + 9 * fall + 5 * win));
  set('head', head);
  for (const [i, name] of ['tail', 'tail2'].entries()) {
    set(
      name,
      multiply(
        head,
        swing(226, 94, (1 + 0.24 * i) * (hit * 26 + focus * 16 + 19 * tuck - 33 * fall + 5 * win)),
      ),
    );
  }
  const front = multiply(
    trunk,
    swing(262, 148, 36 * hit + 28 * focus - 14 * tuck + 37 * fall + 16 * win),
  );
  apply(['upper_arm_l', 'upper_arm_l2', 'forearm_l', 'hand_l'], front);
  const upper = multiply(
    trunk,
    swing(174, 136, 43 * hit + 28 * focus + 14 * tuck - 71 * fall - 124 * win),
  );
  set('upper_arm_r', upper);
  set(
    'forearm_r',
    multiply(upper, swing(196, 179, 34 * hit + 50 * focus - 30 * tuck + 58 * fall + 65 * win)),
  );
  const belt = pivot(185, 211, ...hip, angle * 0.65);
  set('skirt3', belt);
  for (const [i, n] of ['skirt', 'skirt2'].entries()) {
    set(
      n,
      multiply(
        belt,
        swing(211 + i * 10, 206, hit * 17 - focus * 9 + 24 * tuck - (43 + i * 8) * fall - 6 * win),
      ),
    );
  }
  // Each foot follows the hip through the takeoff and back fall.
  for (const [name, px, py, ax, ay, side] of [
    ['l', 199, 211, 311, 320, 1],
    ['r', 172, 211, 78, 325, -1],
  ]) {
    const r = side === 1 ? -48 * fall - 52 * tuck : -141 * fall + 43 * tuck;
    const y = dy - fall * 110;
    const d = 1 - y / (ay - py);
    const leg = multiply(pivot(px, py, px, py + dy, r), {
      a: 1,
      b: 0,
      c: 0,
      d,
      x: 0,
      y: (196 - py) * (1 - d),
    });
    set('thigh_' + name, leg);
    const a = (r * Math.PI) / 180;
    const x1 = px + (ax - px) * Math.cos(a) - (ay - py) * d * Math.sin(a);
    const y1 = py + dy + (ax - px) * Math.sin(a) + (ay - py) * d * Math.cos(a);
    set('foot_' + name, pivot(ax, ay, x1, y1, side === 1 ? r * 0.82 : -12 * fall + 20 * tuck));
  }
}
const { doc } = await rig('examples/renzo/character.json');
const rigged = leadJab(doc, contactPose(doc), {
  frames: 181,
  id: 'reactions',
  name: 'Reactions',
  jabTime: () => 0,
  pose,
  page: { width: 660, height: 706, originX: 320, originY: 320, name: 'Renzo · Fight reactions' },
});
const bytes = serialize(rigged);
assert.deepEqual(validate(parseDocument(Buffer.from(bytes))), []);
await mkdir('out/fight', { recursive: true });
await writeFile('out/fight/reactions.obone', bytes);
await render('out/fight/reactions.obone', 'out/fight/reactions', { scale: 2 });
