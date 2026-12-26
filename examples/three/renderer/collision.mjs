import { normBone } from './motion.mjs';
export function boxesFor(character, cfg, mv, f) {
  const { axisX: AX, groundY: AY } = cfg;
  const B = f.bones;
  const P = (n) => B[normBone(n)]?.screen ?? B[normBone(n).replace(/^handslot/, 'hand')]?.screen;
  // hurtboxes (Clsn2) from projected bones: head/torso box and legs box
  const head = P('head'),
    chest = P('chest'),
    hips = P('hips');
  const feet = [P('toes.l'), P('toes.r'), P('foot.l'), P('foot.r')].filter(Boolean);
  const [bx0, by0, bx1, by1] = f.bounds; // silhouette bounds in screen px
  const headTop = character?.hurtbox?.headHeight != null ? head[1] - character.hurtbox.headHeight : by0;
  const hipY = hips[1];
  const xs = [head[0], chest[0], hips[0]];
  const torsoHalf = character?.hurtbox?.torsoHalfWidth ?? Math.max(14, (bx1 - bx0) * 0.28);
  const upper = [
    Math.round(Math.min(...xs) - torsoHalf - AX),
    Math.round(headTop - AY),
    Math.round(Math.max(...xs) + torsoHalf - AX),
    Math.round(hipY + 6 - AY),
  ];
  const legXs = [hips[0], ...feet.map((p) => p[0])];
  const lower = [
    Math.round(Math.min(...legXs) - 16 - AX),
    Math.round(hipY + 6 - AY),
    Math.round(Math.max(...legXs) + 16 - AX),
    Math.round(Math.min(AY, by1 + 1) - AY),
  ];
  const c2 = [upper, lower];
  let c1 = [];
  if (mv.active && f.tick >= mv.active[0] && f.tick <= mv.active[1]) {
    const hb = (mv.hit_bones ?? ['handslot.r']).map((n) => P(n)).filter(Boolean);
    if (hb.length) {
      const pad = mv.hit_radius ?? 9;
      const x0 = Math.min(...hb.map((p) => p[0])) - pad,
        x1 = Math.max(...hb.map((p) => p[0])) + pad;
      const y0 = Math.min(...hb.map((p) => p[1])) - pad,
        y1 = Math.max(...hb.map((p) => p[1])) + pad;
      c1 = [[Math.round(x0 - AX), Math.round(y0 - AY), Math.round(x1 - AX), Math.round(y1 - AY)]];
    }
  }
  return { c1, c2 };
}
