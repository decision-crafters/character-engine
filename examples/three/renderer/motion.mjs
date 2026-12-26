export const DEFORM_BONES = [
  'root',
  'hips',
  'spine',
  'chest',
  'head',
  'upperarm.l',
  'lowerarm.l',
  'wrist.l',
  'hand.l',
  'upperarm.r',
  'lowerarm.r',
  'wrist.r',
  'hand.r',
  'upperleg.l',
  'lowerleg.l',
  'foot.l',
  'toes.l',
  'upperleg.r',
  'lowerleg.r',
  'foot.r',
  'toes.r',
];
export function chainBones(cfg) {
  return (cfg?.chains ?? []).flatMap((c) => (c.bones ?? []).map((b) => b.name));
}

export const normBone = (n) => String(n).replace(/\./g, '').toLowerCase();
const KNOWN = new Set(DEFORM_BONES.map(normBone));
const knownBone = (b, extra = []) =>
  KNOWN.has(normBone(b)) || extra.some((e) => normBone(e) === normBone(b));

export function validateMove(mv, file = '', extraBones = []) {
  const errs = [],
    warns = [];
  const E = (m) => errs.push(`${file}${file ? ': ' : ''}${m}`);
  if (!mv || typeof mv !== 'object') {
    E('move must be a JSON object');
    return { errs, warns };
  }
  if (!Number.isInteger(mv.group) || mv.group < 0)
    E('"group" must be a non-negative integer (sprite group / action number, e.g. 0 idle, 200 punch)');
  if (!Array.isArray(mv.keys) || mv.keys.length === 0) {
    E('"keys" must be a non-empty array');
    return { errs, warns };
  }
  if (mv.interp && !['step', 'linear'].includes(mv.interp)) E('"interp" must be "step" or "linear"');
  let prev = -1;
  mv.keys.forEach((k, i) => {
    if (!Number.isInteger(k.tick) || k.tick < 0) E(`keys[${i}].tick must be a non-negative integer`);
    else if (k.tick <= prev)
      E(
        `keys[${i}].tick ${k.tick} is not after the previous key tick ${prev} (keys must be sorted, unique ticks)`,
      );
    prev = k.tick;
    if (i === 0 && k.tick !== 0) E('the first key must be at tick 0');
    const bones = k.bones ?? {};
    if (typeof bones !== 'object' || Array.isArray(bones)) E(`keys[${i}].bones must be an object`);
    for (const [bn, v] of Object.entries(bones)) {
      if (!knownBone(bn, extraBones))
        E(
          `keys[${i}]: unknown or non-deforming bone "${bn}". Use: ${[...DEFORM_BONES, ...extraBones].join(', ')}`,
        );
      const rot = Array.isArray(v) ? v : v?.rot;
      if (
        rot !== undefined &&
        !(
          Array.isArray(rot) &&
          rot.length === 3 &&
          rot.every((x) => typeof x === 'number' && isFinite(x))
        )
      )
        E(`keys[${i}].bones["${bn}"] rotation must be [rx, ry, rz] numbers`);
      if (Array.isArray(rot) && rot.some((x) => Math.abs(x) > 180))
        warns.push(`${file}: keys[${i}] ${bn} angle beyond +-180`);
      if (!Array.isArray(v) && v?.move && !(Array.isArray(v.move) && v.move.length === 3))
        E(`keys[${i}].bones["${bn}"].move must be [dx,dy,dz]`);
    }
    if (
      k.hips_move &&
      !(
        Array.isArray(k.hips_move) &&
        k.hips_move.length === 3 &&
        k.hips_move.every((x) => typeof x === 'number')
      )
    )
      E(`keys[${i}].hips_move must be [dx,dy,dz]`);
  });
  if (mv.active !== undefined) {
    if (
      !(
        Array.isArray(mv.active) &&
        mv.active.length === 2 &&
        mv.active.every(Number.isInteger) &&
        mv.active[0] <= mv.active[1]
      )
    )
      E('"active" must be [startTick, endTick] integers');
  }
  if (mv.delay !== undefined) {
    if (typeof mv.delay !== 'object' || Array.isArray(mv.delay))
      E('"delay" must be an object { bone: ticks }');
    else
      for (const [b, d] of Object.entries(mv.delay)) {
        if (!knownBone(b, extraBones)) E(`delay: unknown bone "${b}"`);
        if (typeof d !== 'number' || d < 0 || d > 8)
          E(`delay["${b}"] must be a number of ticks between 0 and 8`);
      }
  }
  if (mv.intent !== undefined && typeof mv.intent !== 'string') E('"intent" must be a one-line string');
  if (mv.projectile !== undefined) {
    const shot = mv.projectile;
    if (mv.active || mv.launch || mv.loop)
      E('projectiles require a grounded non-looping move without melee active ticks');
    if (!Number.isInteger(shot?.tick) || shot.tick < 0 || shot.tick >= moveLength(mv))
      E('projectile.tick must be inside the move');
    if (!Number.isFinite(shot?.speed) || shot.speed <= 0) E('projectile.speed must be positive');
    if (!Number.isInteger(shot?.damage) || shot.damage <= 0)
      E('projectile.damage must be a positive integer');
  }
  if (mv.launch !== undefined) {
    const L = mv.launch;
    if (typeof L !== 'object' || Array.isArray(L))
      E('"launch" must be an object { tick, x, y, gravity }');
    else {
      if (L.tick !== undefined && (!Number.isInteger(L.tick) || L.tick < 0))
        E('launch.tick must be a non-negative integer');
      for (const k of ['x', 'y', 'gravity'])
        if (L[k] !== undefined && (typeof L[k] !== 'number' || !isFinite(L[k])))
          E('launch.' + k + ' must be a number');
      if (L.y !== undefined && L.y >= 0)
        warns.push(
          file + ': launch.y is ' + L.y + '; upward launches are NEGATIVE in Ikemen (e.g. -9.6)',
        );
    }
  }
  if (
    mv.action !== undefined &&
    !(Number.isInteger(mv.action) || (Array.isArray(mv.action) && mv.action.every(Number.isInteger)))
  )
    E('"action" must be an integer or an array of integers');
  mv.keys.forEach((k, i) => {
    if (k.fx !== undefined && k.fx !== null && typeof k.fx !== 'string')
      E('keys[' + i + '].fx must be the name of an effect in the character config');
  });
  for (const hb of mv.hit_bones ?? [])
    if (!knownBone(hb, extraBones) && !/^handslot[lr]$/.test(normBone(hb)))
      E(`hit_bones: unknown bone "${hb}"`);
  return { errs, warns };
}

export function moveLength(mv) {
  const last = mv.keys[mv.keys.length - 1];
  return mv.ticks ?? last.tick + (last.hold ?? 1);
}

function keyPose(k) {
  const pose = {};
  for (const [bn, v] of Object.entries(k.bones ?? {})) {
    const n = normBone(bn);
    pose[n] = Array.isArray(v) ? { rot: v } : { rot: v.rot, move: v.move };
  }
  if (k.hips_move) pose.hips = { ...(pose.hips ?? {}), move: k.hips_move };
  if (k.fx) pose._fx = k.fx;
  return pose;
}

const lerp = (a, b, t) => a + (b - a) * t;
function lerpPose(A, B, t) {
  const out = {};
  for (const n of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (n === '_fx') continue;
    const a = A[n] ?? {},
      b = B[n] ?? {};
    const ar = a.rot ?? [0, 0, 0],
      br = b.rot ?? [0, 0, 0];
    out[n] = { rot: [0, 1, 2].map((i) => lerp(ar[i] ?? 0, br[i] ?? 0, t)) };
    if (a.move || b.move) {
      const am = a.move ?? [0, 0, 0],
        bm = b.move ?? [0, 0, 0];
      out[n].move = [0, 1, 2].map((i) => lerp(am[i], bm[i], t));
    }
  }
  if (A._fx) out._fx = A._fx;
  return out;
}

// Pose of the move at a (possibly fractional) tick, ignoring delays.
function poseAt(mv, t) {
  const n = moveLength(mv),
    keys = mv.keys;
  const interp = mv.interp ?? 'step';
  if (mv.loop) {
    t = ((t % n) + n) % n;
  } else {
    t = Math.max(0, Math.min(t, keys[keys.length - 1].tick));
  }
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].tick <= t) i++;
  const k = keys[i];
  let pose = keyPose(k);
  if (interp === 'linear') {
    const next = keys[i + 1] ?? (mv.loop ? { ...keys[0], tick: n } : null);
    if (next && next.tick > k.tick)
      pose = lerpPose(pose, keyPose(next), (t - k.tick) / (next.tick - k.tick));
  }
  return { pose, keyIndex: i, isKey: k.tick === t, phase: k.phase ?? '' };
}

// Sample every tick. step (default): each key holds until the next key (snappy arcade drawings).
// linear: interpolate between keys. Looping moves hold/interpolate from the last key back to key 0.
// "delay": { "lowerarm.r": 2 } makes that bone read the motion from 2 ticks earlier (overlap / follow-through).
// A delayed bone uses linear interpolation of its own track so the lag is visible even with stepped keys.
export function sampleMove(mv) {
  const n = moveLength(mv),
    out = [];
  const delays = {};
  for (const [b, d] of Object.entries(mv.delay ?? {})) delays[normBone(b)] = d;
  for (let t = 0; t < n; t++) {
    const base = poseAt(mv, t);
    const pose = { ...base.pose };
    for (const [b, d] of Object.entries(delays)) {
      if (!d) continue;
      const lag = poseAt({ ...mv, interp: 'linear' }, t - d).pose;
      if (lag[b]) pose[b] = lag[b];
      else delete pose[b];
    }
    out.push({ tick: t, keyIndex: base.keyIndex, isKey: base.isKey, phase: base.phase, pose });
  }
  return out;
}
