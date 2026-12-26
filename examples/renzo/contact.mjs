import { localFromWorld, setupWorld, multiply, invert, gridMesh } from '@openbone/core';
import { OpenBoneInstance } from '@openbone/runtime';
export function contactPose(source) {
  const pose = structuredClone(source);
  pose.name = 'Renzo · Left straight · Contact';
  pose.width = 508;
  const bones = pose.skeleton.bones;
  const byName = (n) => bones.find((b) => b.name === n);
  const guard = setupWorld(source);
  const id = { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
  const rad = (a) => (a * Math.PI) / 180;
  // Map in the original 402x392 page, world +Y up. Extend the camera only on the right.
  function turn(px, py, x, y, angle, s = 1) {
    const a = s * Math.cos(rad(angle)),
      b = s * Math.sin(rad(angle));
    return {
      a,
      b,
      c: -b,
      d: a,
      x: x - 201 - a * (px - 201) - b * (196 - py),
      y: 196 - y + b * (px - 201) - a * (196 - py),
    };
  }
  function vect(m, x, y) {
    return [m.a * x + m.b * y + m.x, m.c * x + m.d * y + m.y];
  }
  function screen(m, x, y) {
    const [u, v] = vect(m, x - 201, 196 - y);
    return [201 + u, 196 - v];
  }
  const m = new Map();
  function set(n, delta) {
    const bone = byName(n),
      w = multiply(delta, guard.get(bone.id));
    m.set(n, w);
  }
  function aim(n, x, y, tx, ty) {
    const b = byName(n),
      r = Math.atan2(y - ty, tx - x);
    b.length = Math.hypot(tx - x, ty - y);
    m.set(n, {
      a: Math.cos(r),
      b: -Math.sin(r),
      c: Math.sin(r),
      d: Math.cos(r),
      x: x - 201,
      y: 196 - y,
    });
  }
  // Turn in from the hips. Counter-rotate the face and leave the back hand in guard.
  set('torso', turn(187, 207, 191, 207, 13));
  for (const n of ['thigh_l', 'thigh_r', 'skirt3']) set(n, id);
  const head = turn(235, 115, 263, 125, -4);
  set('head', head);
  for (const n of ['tail', 'tail2']) {
    const b = guard.get(byName(n).id),
      x = 201 + b.x,
      y = 196 - b.y;
    set(n, turn(x, y, ...screen(head, x, y), n === 'tail' ? 7 : 9));
  }
  set('skirt', turn(211, 206, 211, 206, 11));
  set('skirt2', turn(221, 205, 221, 205, 15));
  const rear = turn(175, 130, 192, 126, 6);
  set('upper_arm_r', rear);
  set('forearm_r', turn(196, 179, ...screen(rear, 196, 179), -3));
  const fist = turn(310, 137, 437, 126, 98, 1.105);
  set('upper_arm_l', turn(262, 148, 278, 150, -55, 0.95));
  aim('upper_arm_l2', 287, 149, 351, 144);
  aim('forearm_l', 351, 144, 437, 126);
  set('hand_l', fist);
  for (const b of bones) {
    if (!m.has(b.name)) continue;
    const pw = setupWorld(pose).get(b.parent);
    const local = localFromWorld(pw, m.get(b.name), b.inherit, b);
    for (const p of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'shearX', 'shearY']) b[p] = local[p];
  }
  const w = setupWorld(pose);
  const input = new OpenBoneInstance(source).drawList();
  const att = pose.skeleton.skins[0].attachments;
  function mesh(name, cols, rows, warp) {
    const item = input.find((i) => i.image.id === 'tex_' + name);
    const slot = pose.skeleton.slots.find((s) => s.id === item.slot.data.id);
    const key = item.attachment.name;
    const a = att[slot.id][key],
      inverse = invert(w.get(slot.bone));
    const grid = gridMesh(a.width, a.height, cols, rows);
    for (let i = 0; i < grid.uvs.length; i += 2) {
      const x = 201 + item.vertices[0] + a.width * grid.uvs[i];
      const y = 196 - item.vertices[1] + a.height * grid.uvs[i + 1];
      const [x1, y1] = warp(x, y);
      [grid.vertices[i], grid.vertices[i + 1]] = vect(inverse, x1 - 201, 196 - y1);
    }
    att[slot.id][key] = { name: key, type: 'mesh', image: a.image, color: a.color, ...grid };
  }
  // The guard biceps layer also contains the inner elbow crease. Unfold it along
  // the punch axis using transverse sections. Leave the original painted UVs intact.
  // Columns: source X, source midline, reach, target midline, thickness multiplier.
  const sections = [
    [245, 161, 265, 148, 1.08],
    [253, 168, 281, 149, 1.12],
    [261, 171, 297, 150, 1.08],
    [269, 173, 315, 148, 1.025],
    [277, 176, 334, 146, 0.91],
    [283, 179, 349, 144, 0.8],
    [287, 181, 357, 142, 0.78],
    [297, 179, 371, 137, 0.79],
    [305, 177, 381, 134, 0.76],
    [317, 172, 396, 133, 0.74],
    [329, 171, 408, 132, 0.72],
  ];
  mesh('bicepsLeft', 42, 12, (x, y) => {
    const i = sections.findIndex((row) => row[0] >= x);
    const lo = sections[Math.max(0, i - 1)],
      hi = sections[Math.max(1, i)];
    const t = (x - lo[0]) / (hi[0] - lo[0]);
    const [, cy, reach, h, s] = lo.map((v, j) => v + (hi[j] - v) * t);
    return [reach, h + s * (y - cy)];
  });
  // Keep the wrap crossing the forearm instead of stretching painted seams lengthwise.
  mesh('wrapLeft', 14, 24, (x, y) => {
    const v = y - 136,
      u = x - (310 - 0.095 * v);
    const k = 1.035 + 0.04 * Math.cos(v / 18);
    return [437 - 1.15 * v + 0.17 * u, 126 + 0.214 * v + u * k];
  });
  return pose;
}
