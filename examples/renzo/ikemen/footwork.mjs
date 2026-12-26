// A planted step, crouching guard and pre-fight salute. Root travel is applied by the game.
import { parseDocument, serialize, validate, multiply } from '@openbone/core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { rig } from '../../../src/rig.ts';
import { render } from '../../../src/render.ts';
import { leadJab } from '../jab.mjs';
import { contactPose } from '../contact.mjs';

function pose(f, { set, pivot }) {
  const step = f < 16,
    crouch = f >= 16 && f < 28;
  const a = step ? (f * Math.PI) / 8 : 0;
  const down = crouch ? Math.sin((Math.PI * (f - 16)) / 11) ** 2 : 0;
  const bow = f >= 28 ? Math.sin((Math.PI * (f - 28)) / 19) ** 2 : 0;
  const x = -4 * Math.sin(a) - 10 * down;
  const y = 4 * Math.sin(2 * a) + 38 * down - 11 * bow;
  const tilt = 3 * Math.sin(a) + 8 * down + 9 * bow;
  const torso = pivot(185, 211, 185 + x, 211 + y, tilt);
  const turn = (x, y, r) => pivot(x, y, x, y, r);
  set('torso', torso);
  const head = multiply(torso, turn(235, 115, -tilt * 0.75 + 14 * bow));
  set('head', head);
  for (const [i, id] of ['tail', 'tail2'].entries())
    set(id, multiply(head, turn(226, 94, (1 + i * 0.4) * (7 * Math.sin(a) + 11 * down + 6 * bow))));
  for (const [i, id] of ['skirt3', 'skirt', 'skirt2'].entries())
    set(id, pivot(210, 206, 210 + x, 206 + y, i * (6 * Math.sin(a) - 8 * down)));
  for (const [side, sign, ax, ay] of [
    ['l', 1, 311, 320],
    ['r', -1, 78, 325],
  ]) {
    const shift = sign * (29 * Math.sin(a) + 7 * down);
    const lift = step ? 18 * Math.max(0, sign * Math.cos(a)) ** 2 : 0;
    const k = (shift - x) / (ay - 211),
      d = 1 - (lift + y) / (ay - 211);
    set('thigh_' + side, { a: 1, b: -k, c: 0, d, x: x - 15 * k, y: -y + 15 * (d - 1) });
    set('foot_' + side, pivot(ax, ay, ax + shift, ay - lift, -sign * lift * 0.45));
  }
  const front = multiply(torso, turn(262, 148, -18 * down + 17 * bow - 4 * Math.sin(a)));
  for (const id of ['upper_arm_l', 'upper_arm_l2', 'forearm_l', 'hand_l']) set(id, front);
  const rear = multiply(torso, turn(174, 136, -21 * down + 25 * bow + 4 * Math.sin(a)));
  set('upper_arm_r', rear);
  set('forearm_r', multiply(rear, turn(196, 179, -10 * down - 54 * bow)));
}
const { doc } = await rig('examples/renzo/character.json');
const model = leadJab(doc, contactPose(doc), {
  id: 'footwork',
  name: 'Footwork',
  frames: 48,
  pose,
  jabTime: () => 0,
  page: { name: 'Renzo · Footwork', width: 490, height: 534, originX: 235, originY: 328 },
});
const bytes = serialize(model);
assert.deepEqual(validate(parseDocument(Buffer.from(bytes))), []);
await mkdir('out/ikemen', { recursive: true });
await writeFile('out/ikemen/footwork.obone', bytes);
await render('out/ikemen/footwork.obone', 'out/ikemen/footwork', { scale: 2 });
