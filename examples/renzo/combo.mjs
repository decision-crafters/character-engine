// Distances are in guard artboard pixels. Positive Y goes down on the page.
import { multiply } from '@openbone/core';
const frames = 324;
const rad = (a) => (a * Math.PI) / 180;
const smooth = (t) => t * t * (3 - 2 * t);
function sample(t, points) {
  for (let i = 1; i < points.length; i++) {
    const [a, x] = points[i - 1],
      [b, y] = points[i];
    if (t <= b) return x + (y - x) * smooth(Math.max(0, (t - a) / (b - a)));
  }
  return points.at(-1)[1];
}
function jump(t, start, end, height) {
  if (t <= start || t >= end) return 0;
  const f = (t - start) / (end - start);
  return 4 * height * f * (1 - f);
}
export const strikes = [
  { tick: 49, label: 'Step jab', hand: 'Left' },
  { tick: 72, label: 'Cross', hand: 'Right' },
  { tick: 156, label: 'Body jab', hand: 'Left' },
  { tick: 193, label: 'Rising uppercut', hand: 'Right' },
];

// Reuse the two original deformed elbow and wrist tracks at their native speed.
function jabTime(f) {
  for (const start of [19, 126]) {
    const t = f - start;
    if (t >= 0 && t <= 49) return t;
    if (t > 49 && t <= 59) return 49 + 4.1 * (t - 49);
  }
  return 0;
}

export function motion(f) {
  const C = (...keys) => sample(f, keys);
  const cross = C([59, 0], [66, 0.22], [72, 1], [76, 1], [89, 0]);
  const cover = C([86, 0], [98, 1], [111, 1], [125, 0]);
  const slip = C([108, 0], [124, 1], [132, 0.85], [144, 0]);
  const body = C([135, 0], [154, 1], [162, 1], [174, 0]);
  const wind = C([160, 0], [177, 1], [182, 1], [192, 0]);
  const rise = C([181, 0], [186, 0.26], [193, 1], [202, 1], [221, 0]);
  const land = C([216, 0], [226, 1], [240, 0]);
  const retreat = C([245, 0], [255, 1], [275, 1], [291, 0]);
  const air = jump(f, 187, 223, 79);
  const left = {
    x: C(
      [22, 0],
      [39, 56],
      [135, 56],
      [151, 94],
      [187, 94],
      [223, 128],
      [265, 128],
      [282, 63],
      [294, 63],
      [307, 0],
    ),
    lift:
      jump(f, 22, 39, 17) +
      jump(f, 135, 151, 13) +
      air * 1.47 +
      jump(f, 265, 282, 15) +
      jump(f, 294, 307, 10),
  };
  const right = {
    x: C(
      [38, 0],
      [49, 56],
      [151, 56],
      [166, 94],
      [187, 94],
      [223, 128],
      [249, 128],
      [266, 63],
      [281, 63],
      [295, 0],
    ),
    lift:
      jump(f, 38, 49, 12) +
      jump(f, 151, 166, 12) +
      air * 0.9 +
      jump(f, 249, 266, 13) +
      jump(f, 281, 295, 11),
  };
  const x =
    (left.x + right.x) / 2 + 13 * cross - 9 * cover + 12 * slip - 13 * wind + 9 * rise - 6 * retreat;
  const bounce = C(
    [0, 0],
    [10, -5],
    [21, 5],
    [31, -3],
    [41, 0],
    [55, 0],
    [62, 6],
    [72, -4],
    [76, -4],
    [89, 5],
    [101, 0],
    [140, 0],
    [148, -1],
    [155, 0],
    [231, 0],
    [245, -5],
    [251, 4],
    [263, -4],
    [276, 4],
    [289, -5],
    [305, 4],
    [317, -2],
    [324, 0],
  );
  const y = bounce + 12 * cover + 40 * slip + 19 * body + 24 * wind - 11 * rise + 23 * land - air;
  return { x, y, left, right, cross, cover, slip, body, wind, rise, land, retreat, air };
}

// Rotate around a joint and lengthen only along the bone's own axis as it
// turns from a foreshortened view towards the plane of the screen.
function segment(pivot, from, to, target, angle, stretch) {
  const [x, y] = from,
    [u, v] = to;
  const axis = (Math.atan2(v - y, u - x) * 180) / Math.PI;
  const length = Math.hypot(u - x, v - y) * stretch;
  const tip = [
    target[0] + length * Math.cos(rad(axis + angle)),
    target[1] + length * Math.sin(rad(axis + angle)),
  ];
  const align = pivot(x, y, 201, 196, -axis);
  const turn = pivot(201, 196, ...target, axis + angle);
  return {
    tip,
    matrix: multiply(turn, {
      ...align,
      a: align.a * stretch,
      b: align.b * stretch,
      x: align.x * stretch,
    }),
  };
}

function pose(f, { set, adjust, pivot, unit, lean, load, dx, dy }) {
  const { x, y, left, right, cross, cover, slip, body, wind, rise, land, retreat, air } = motion(f);
  const C = (...keys) => sample(f, keys);
  const tilt =
    16 * cross - 8 * cover + 14 * slip + 5 * body - 9 * wind + 6 * rise + 9 * land - 5 * retreat;

  const torso = pivot(187, 207, 187 + x, 207 + y, tilt);
  adjust('torso', torso);
  const headX = x + 25 * cross - 14 * cover + 24 * slip - 14 * wind + 6 * rise + 12 * land - 8 * retreat;
  const headY = y + 10 * cross + 3 * cover + 14 * slip + 6 * wind - 10 * rise + 7 * land;
  const head = pivot(
    235,
    115,
    235 + headX,
    115 + headY,
    5 * cross + 5 * cover + 7 * slip - 12 * rise + 6 * land,
  );
  adjust('head', head);
  const flutter = C(
    [0, 0],
    [14, -4],
    [32, 6],
    [49, 0],
    [60, -5],
    [76, 12],
    [94, -7],
    [113, 4],
    [125, -13],
    [143, 6],
    [155, 0],
    [176, -12],
    [191, 10],
    [202, -18],
    [219, 19],
    [227, 9],
    [240, -8],
    [255, 4],
    [275, -10],
    [294, 5],
    [310, -3],
    [324, 0],
  );
  for (const [i, n] of ['tail', 'tail2'].entries()) {
    adjust(n, multiply(head, pivot(226, 94, 226, 94, flutter * (1 + i * 0.45))));
  }
  adjust('skirt3', pivot(207, 206, 207 + x, 206 + y, 0.25 * tilt));
  const cloth = C(
    [0, 0],
    [13, 3],
    [23, -5],
    [39, 10],
    [49, 0],
    [62, -9],
    [76, 17],
    [90, -10],
    [111, 8],
    [128, -11],
    [146, 8],
    [156, 0],
    [176, -12],
    [195, 24],
    [210, 12],
    [224, -20],
    [241, 9],
    [257, -10],
    [272, -19],
    [286, 6],
    [301, -14],
    [317, 3],
    [324, 0],
  );
  for (const [i, n] of ['skirt', 'skirt2'].entries()) {
    adjust(n, pivot(211 + i * 10, 206, 211 + i * 10 + x, 206 + y, cloth * (1 + i * 0.38)));
  }

  // Bind each trouser cuff to its own ankle while the other foot is planted.
  for (const [s, foot, ankle] of [
    ['l', left, 320],
    ['r', right, 325],
  ]) {
    const k = (foot.x - x) / (ankle - 211),
      d = 1 - (foot.lift + y) / (ankle - 211);
    set('thigh_' + s, { ...unit, b: -k, d, x: x - 15 * k, y: -y + 15 * (d - 1) });
    const toe = s === 'l' ? (9 * air) / 79 : (-13 * air) / 79;
    set(
      'foot_' + s,
      pivot(s === 'l' ? 311 : 78, ankle, (s === 'l' ? 311 : 78) + foot.x, ankle - foot.lift, toe),
    );
  }

  const lead = pivot(
    262,
    148,
    262 + x + 12 * cross - 9 * wind,
    148 + y + 6 * cross + 10 * rise,
    7 * body - 10 * cover + 12 * rise + 7 * land,
  );
  const shield = pivot(298, 181, 298, 181, -8 * cover - 9 * cross - 6 * slip - 9 * wind);
  for (const n of ['upper_arm_l', 'upper_arm_l2', 'forearm_l', 'hand_l']) {
    adjust(n, n === 'forearm_l' || n === 'hand_l' ? multiply(lead, shield) : lead);
  }

  // Until the second strike loads, retain the exact approved rear guard.
  if (f <= 59) {
    adjust('upper_arm_r', { ...unit, x, y: -y });
    adjust('forearm_r', { ...unit, x, y: -y });
    return;
  }
  // Chain the near fist to the actual elbow and wrist, including during recoil.
  const strike = cross + rise;
  const shoulder = [174, 136],
    elbow = [196, 182],
    wrist = [232, 156];
  const target = [
    174 +
      x +
      dx +
      17 * lean +
      61 * cross +
      9 * cover +
      22 * slip -
      12 * wind +
      44 * rise +
      11 * land -
      6 * retreat,
    136 + y + dy - 4 * lean - 4 * cross - 11 * cover + 4 * slip + 11 * wind - 10 * rise + 3 * land,
  ];
  const arm = segment(
    pivot,
    shoulder,
    elbow,
    target,
    6 * lean - 3 * load - 61 * cross - 38 * cover - 11 * slip + 28 * wind - 84 * rise,
    1 + 0.49 * cross + 0.39 * rise,
  );
  const fore = segment(
    pivot,
    elbow,
    wrist,
    arm.tip,
    -3 * lean - 7 * load + 33 * cross - 38 * cover - 15 * slip + 44 * wind - 41 * rise,
    1 + 0.54 * cross + 0.36 * rise,
  );
  const hand = pivot(
    ...wrist,
    ...fore.tip,
    -3 * lean - 7 * load + 34 * cross - 28 * cover - 15 * slip + 26 * wind - 46 * rise,
    1 + 0.13 * strike,
  );
  set(
    'deltoid',
    pivot(
      ...shoulder,
      ...target,
      6 * lean - 3 * load - 24 * strike - 10 * cover + 7 * wind,
      1 + 0.07 * strike,
    ),
  );
  set('upper_arm_r', arm.matrix);
  set('forearm_r', fore.matrix);
  set('hand_r', hand);
}
export const combo = {
  name: 'Rooftop combo',
  id: 'combo01',
  frames,
  pose,
  jabTime,
  page: { name: 'Renzo · Rooftop combo', width: 656, height: 534, originX: 235, originY: 328 },
};
