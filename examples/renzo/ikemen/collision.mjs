import { sampleRig, translate } from '../../../src/exporters/mugen/hitboxes.ts';
import { motion } from '../combo.mjs';
const parts = ['head', 'chest', 'belt', 'bootLeft', 'bootRight', 'fistLeft', 'fistRight'];
const [combo, reactions, step] = await Promise.all([
  sampleRig('out/combo/renzo.obone', parts, 324),
  sampleRig('out/fight/reactions.obone', parts, 181),
  sampleRig('out/ikemen/footwork.obone', parts, 48),
]);
const center = ([l, t, r, b]) => [(l + r) / 2, (t + b) / 2];

export function collision(n, move, i, ground) {
  const mesh = n < 0 ? reactions[-n] : n >= 400 ? step[n - 400] : combo[n];
  const m = n < 0 || n >= 400 ? null : motion(n);
  const x = m ? -(m.left.x + m.right.x) / 2 : 0;
  const y = n < 0 ? 320 - ground : -189 + (m?.air ?? 0);
  const offset = (box) => translate(box, x, y);
  const [hx, hy] = center(mesh.head),
    [cx, cy] = center(mesh.chest);
  const [lx, ly] = center(mesh.bootLeft),
    [rx, ry] = center(mesh.bootRight);
  const [bx, by] = center(mesh.belt);
  const hurt = [
    offset([hx - 39, hy - 49, hx + 39, hy + 52]),
    offset([cx - 68, cy - 59, cx + 68, cy + 55]),
    offset([
      Math.min(rx, lx, bx) + 38,
      Math.min(by, ry, ly) - 8,
      Math.max(rx, lx, bx) - 38,
      Math.max(ry, ly, by) + 28,
    ]),
  ];
  // Narrow crossed legs still need a positive-width box.
  const legs = hurt[2],
    middle = (legs[0] + legs[2]) / 2;
  if (legs[2] - legs[0] < 78) {
    legs[0] = Math.round(middle) - 39;
    legs[2] = legs[0] + 78;
  }
  const hit = [];
  if (move?.active && i >= move.active[0] && i <= move.active[1]) {
    const [u, v] = center(mesh[move.right ? 'fistRight' : 'fistLeft']);
    hit.push(offset([u - (move.id === 1200 ? 110 : 76), v - 30, u + 34, v + 33]));
  }
  return { hurt, hit };
}
