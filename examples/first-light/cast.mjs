import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { exportFighter } from '../../src/exporters/mugen/index.ts';
import { buildPalette, quantize } from '../../src/exporters/mugen/palette.ts';
import { encodeIndexedPng } from '../../src/exporters/mugen/png.ts';
import { impactSounds } from '../../examples/renzo/fight/audio.mjs';
import { common, attacks } from '../../examples/renzo/ikemen/moves.mjs';
const { PI, sin, cos, atan2, hypot, acos, abs, round, min, max } = Math,
  rad = PI / 180;
const curve = (x, a = 0, b = 1) => {
  let t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mul = (A, B) => [
  A[0] * B[0] + A[2] * B[1],
  A[1] * B[0] + A[3] * B[1],
  A[0] * B[2] + A[2] * B[3],
  A[1] * B[2] + A[3] * B[3],
  ...pos(A, B[4], B[5]),
];
const pos = ([a, b, c, d, x, y], u, v) => [a * u + c * v + x, b * u + d * v + y];
const tr = (x = 0, y = 0, t = 0, s = 1, k = s) => [
  s * cos(t),
  s * sin(t),
  -k * sin(t),
  k * cos(t),
  x,
  y,
];
const rot = (x, y, a, s = 1, k = s) => mul(mul(tr(x, y), tr(0, 0, a, s, k)), tr(-x, -y));
function raster(c, x, y, group, image) {
  const w = c.width,
    h = c.height,
    data = c.getContext('2d').getImageData(0, 0, w, h).data;
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 105 ? 255 : 0;
  return { w, h, data, axisX: round(x), axisY: round(y), group, image };
}
for (let bird of [false, true]) {
  const id = bird ? 'bennu' : 'sable',
    dir = '../../examples/' + id + '/',
    rig = JSON.parse(read(dir + 'character.json'));
  const layer = Object.fromEntries(rig.layers.map((l) => [l.id, l]));
  for (let l of rig.layers) l.tex = await loadImage(dir + l.file);
  const sc = bird ? 0.706 : 0.943,
    ox = bird ? 315 : 221,
    oy = bird ? 547 : 363;
  const ice = bird
    ? ['#aa2417', '#fc5921', '#ffac26', '#fff382']
    : ['#512faf', '#8559ef', '#d4a1ff', '#ffebff'];
  const sprites = [],
    actions = new Map(),
    cache = new Map(),
    sheet = createCanvas(6 * 304, 3 * 245),
    pr = sheet.getContext('2d');
  pr.fillStyle = '#364060';
  pr.fillRect(0, 0, sheet.width, sheet.height);
  const sample = [
    'stand',
    'walk',
    'crouch',
    'jump',
    'guard',
    'hit',
    'jab',
    'cross',
    'low',
    'shot',
    'dash',
    'rise',
    'tumble',
    'down',
    'up',
    'win',
    'intro',
    'guardlow',
  ];
  function draw(name, t) {
    let x = 0,
      y = 0,
      lean = 0,
      head = 0,
      left = 0,
      lw = 0,
      right = 0,
      rw = 0,
      tilt = 0,
      wing = 0,
      leg = [0, 0, 0, 0],
      flash = 0;
    let punch = 0,
      heavy = 0,
      lift = 0,
      elbow = 0;
    const cycle = sin(2 * PI * t),
      pulse = sin(PI * t),
      fall = name === 'down' || name === 'tumble' || name === 'up';
    switch (name) {
      case 'stand':
        y = 3.8 * cycle;
        lean = 1.8 * cycle;
        head = -2.4 * cycle;
        lw = 5 * cycle;
        rw = -6 * cycle;
        right = 3 * cycle;
        wing = 4 * cycle;
        break;
      case 'walk':
        x = cycle * 4;
        y = -abs(cycle) * 7 + 6;
        lean = 4 + 3 * cycle;
        left = -8 * cycle;
        right = 11 * cycle;
        rw = -13 * cycle;
        leg = [23 * cos(2 * PI * t), -27 * max(0, cycle), -23 * cos(2 * PI * t), -28 * max(0, -cycle)];
        wing = 7 * cycle;
        break;
      case 'jump':
        y = 5;
        lean = 5 - 13 * pulse;
        left = -16;
        lw = -12;
        right = 22;
        rw = -23;
        wing = 17 * pulse;
        leg = [-50, -55 - 31 * pulse, 38, -23 - 31 * pulse];
        break;
      case 'guardlow':
      case 'guard':
      case 'crouch': {
        const low = name !== 'guard',
          shield = name !== 'crouch';
        y = (low ? 66 : 12) * t;
        x = (shield ? -11 : 6) * t;
        lean = (shield ? -4 : 13) * t;
        head = 8 * t;
        left = 22 * t;
        lw = -37 * t;
        right = -39 * t;
        rw = -68 * t;
        wing = -11 * t;
        break;
      }
      case 'intro':
      case 'win': {
        let v = name === 'intro' ? pulse : t;
        x = -9 * v;
        y = 5 * v;
        lean = -9 * v;
        head = -10 * v;
        left = 12 * v;
        lw = 20 * v;
        right = -61 * v;
        rw = -107 * v;
        wing = (bird ? 29 : 13) * v;
        break;
      }
      case 'hit':
        x = -15 * t;
        y = 9 * t;
        lean = -24 * t;
        head = -13 * t;
        left = 23 * t;
        lw = 18 * t;
        right = 25 * t;
        rw = 42 * t;
        wing = 14 * t;
        break;
      case 'down':
      case 'tumble':
      case 'up': {
        let f = name === 'down' ? 1 : name === 'up' ? 1 - t : t;
        tilt = -1.48 * f;
        lean = -7 * f;
        head = -7 * f;
        left = 17 * f;
        lw = 59 * f;
        right = -6 * f;
        rw = 49 * f;
        leg = [-99 * f, 42 * f, 122 * f, 32 * f];
        wing = -41 * f;
        break;
      }
      case 'jab':
      case 'cross':
      case 'low':
      case 'dash':
      case 'shot':
      case 'rise': {
        let active = {
          jab: [0.34, 0.58],
          cross: [0.38, 0.63],
          low: [0.4, 0.64],
          shot: [0.48, 0.68],
          dash: [0.41, 0.62],
          rise: [0.3, 0.6],
        }[name];
        let [a, b] = active,
          f = curve(t, a - 0.22, a) * (1 - curve(t, b, 0.99)),
          wind = sin(PI * min(t / (a - 0.08), 1));
        const upper = name === 'rise',
          low = name === 'low',
          cast = name === 'shot',
          strong = name === 'cross' || name === 'dash';
        x = (strong ? 39 : 23) * f - 13 * wind;
        y = (upper ? 52 : 15) * wind + (low ? 39 : 5) * f;
        lean = (upper ? -4 : strong ? 23 : 14) * f - 10 * wind;
        head = -lean * 0.67 + 6 * wind;
        left = 20 * wind;
        lw = -17 * wind;
        right = 18 * wind;
        rw = -23 * wind;
        wing = 18 * f - 13 * wind;
        punch = strong || upper ? 0 : f;
        heavy = strong || upper || cast ? f : 0;
        lift = upper ? f : 0;
        elbow = low ? f : 0;
        if (upper) leg = [-37 * f, -55 * f, 30 * f, -19 * f];
        if (strong || cast) {
          left += 16 * f;
          lw -= 23 * f;
        }
        if (!heavy) {
          right += 19 * f;
          rw -= 39 * f;
        }
        flash = cast ? wind * 0.8 + f : strong || upper ? f : 0;
      }
    }
    let mx = { hips: tr(x / sc, y / sc) };
    function put(id, deg, absolute = false) {
      const [u, v] = layer[id].bone,
        P = mx[rig.parents[id]];
      mx[id] = mul(P, rot(u, v, deg * rad - (absolute ? atan2(P[1], P[0]) : 0)));
    }
    put('chest', lean);
    put('head', head);
    put('belt', -0.15 * lean);
    put('sash', -lean * 0.4 + cycle * 6 + wing * 0.4);
    if (bird) {
      put('wing', wing);
      put('sashTrail', wing + cycle * 7);
    } else {
      put('scarf', 0);
      put('scarfTrail', wing + cycle * 7);
      put('scarfLower', wing * 0.66 + cos(t * 2 * PI) * 8);
    }
    for (const [j, side] of ['Left', 'Right'].entries()) {
      const lead = !j,
        u = 'upperArm' + side,
        v = 'wrap' + side,
        w = 'fist' + side;
      const fac = lead ? punch : heavy;
      function direction(id, angle, target) {
        let [a, b, c, d] = layer[id].bone;
        let raw = atan2(d - b, c - a) / rad;
        return angle * (1 - fac) + (target - raw) * fac;
      }
      put(u, direction(u, lead ? left : right, lead ? 0 : 9 - 67 * lift), true);
      put(v, direction(v, lead ? lw : rw, lead ? -7 + 19 * elbow : -9 - 75 * lift), true);
      put(w, fac * (bird ? 51 : 62) - lift * 69, true);
      if (bird && j) put('shoulderArmor', 0);
      const thigh = 'trouser' + side,
        shin = 'shin' + side,
        boot = 'boot' + side;
      const [a, b, c, d] = layer[thigh].bone,
        [, , e, f] = layer[shin].bone;
      const [A, B] = pos(mx.hips, a, b),
        E = e + leg[2 * j] / sc,
        F = f + leg[2 * j + 1] / sc;
      const dist = hypot(E - A, F - B),
        L = hypot(c - a, d - b),
        M = hypot(e - c, f - d),
        k = max(1, dist / (L + M - 0.1));
      let ang =
        atan2(F - B, E - A) -
        acos(max(-1, min(1, (dist ** 2 + (L * L - M * M) * k * k) / (2 * dist * L * k))));
      const C = A + k * L * cos(ang),
        D = B + k * L * sin(ang);
      mx[thigh] = mul(tr(A, B, ang - atan2(d - b, c - a), k), tr(-a, -b));
      mx[shin] = mul(tr(C, D, atan2(F - D, E - C) - atan2(f - d, e - c), k), tr(-c, -d));
      mx[boot] = mul(tr(E, F, leg[2 * j + 1] * -0.003), tr(-e, -f));
    }
    if (fall && bird)
      for (let id of ['wing', 'sashTrail'])
        mx[id] = mul(
          mx[id],
          rot(...layer[id].bone.slice(0, 2), 0, 1 - abs(tilt) * 0.48, 1 - abs(tilt) * 0.29),
        );
    if (fall && !bird)
      for (let id of ['scarfTrail', 'scarfLower', 'sash'])
        mx[id] = mul(
          mx[id],
          rot(...layer[id].bone.slice(0, 2), 0, 1 - abs(tilt) * 0.59, 1 - abs(tilt) * 0.32),
        );
    const base = mul(tr(550 + 105 * abs(tilt), 550, tilt, sc), tr(-ox, -oy));
    const wp = (id, tip = 0) => pos(mul(base, mx[id]), ...layer[id].bone.slice(tip * 2));
    const c = createCanvas(1100, 820),
      g = c.getContext('2d');
    for (const l of rig.layers) {
      g.setTransform(...mul(base, mx[l.id]));
      if (l.id === 'scarfTrail') g.drawImage(l.tex, 0, 0, 349, 180, l.x, l.y, 349, 180);
      else g.drawImage(l.tex, l.x, l.y);
    }
    g.resetTransform();
    const fist = wp(heavy ? 'fistRight' : 'fistLeft', 1);
    if (flash > 0.05) {
      const [a, b] = fist;
      g.save();
      g.translate(a, b);
      g.rotate(-lift * 1.27);
      for (let i = 0; i < 3; i++) {
        const r = (45 - 10 * i) * flash;
        g.strokeStyle = ice[i + 1];
        g.lineWidth = 3.5 - i * 0.7;
        g.beginPath();
        g.arc(0, 0, r, -2.4 + cycle * 0.44, 1.86 + cycle * 0.44);
        g.stroke();
        g.beginPath();
        g.moveTo(-5, r);
        g.lineTo(-124 * flash, r * 0.63);
        g.lineTo(-13, r * 0.77);
        g.fillStyle = ice[i + 1];
        g.fill();
      }
      g.restore();
    }
    const pixels = g.getImageData(0, 0, c.width, c.height).data;
    let l = 1100,
      r = 0,
      top = 820,
      bt = 0;
    for (let i = 3; i < pixels.length; i += 4)
      if (pixels[i] > 100) {
        const tx = (i >> 2) % 1100,
          ty = ((i >> 2) / 1100) | 0;
        l = min(tx, l);
        r = max(tx, r);
        top = min(ty, top);
        bt = max(ty, bt);
      }
    if (l <= 0 || bt >= 819 || top <= 0 || r >= 1099) throw Error([name, t, l, r, top, bt].join());
    const floor = fall ? bt : 550;
    const a = createCanvas(r - l + 1, bt - top + 1);
    a.getContext('2d').drawImage(c, -l, -top);
    let image = sprites.length;
    sprites.push(raster(a, 550 - l, floor - top, 10, image));
    function box(p, q, w) {
      return [
        round(min(p[0], q[0]) - 550 - w),
        round(min(p[1], q[1]) - floor - w),
        round(max(p[0], q[0]) - 550 + w),
        round(max(p[1], q[1]) - floor + w),
      ];
    }
    let h = wp('head'),
      b = wp('hips'),
      d = wp('chest', 1);
    let hurt = [
      box(h, wp('head', 1), 32),
      box(b, d, 48),
      ...['Left', 'Right'].map((s) => box(wp('trouser' + s), wp('shin' + s), 26)),
    ];
    let hit = [box(wp(heavy ? 'wrapRight' : 'wrapLeft', 1), fist, 39)];
    return { group: 10, image, hurt, hit: [], contact: hit, texture: a, l, top, floor };
  }
  function pose(n, t) {
    let key = n + ':' + t;
    if (!cache.has(key)) cache.set(key, draw(n, t));
    return cache.get(key);
  }
  for (let [i, n] of sample.entries()) {
    let p = pose(
      n,
      n === 'stand'
        ? 0
        : n === 'walk'
          ? 0.24
          : n === 'guard' || n === 'crouch' || n === 'guardlow' || n === 'win' || n === 'hit'
            ? 1
            : 0.5,
    );
    pr.drawImage(
      p.texture,
      (i % 6) * 304 + 142 + (p.l - 550) * 0.59,
      Math.floor(i / 6) * 245 + 219 + (p.top - p.floor) * 0.59,
      p.texture.width * 0.59,
      p.texture.height * 0.59,
    );
  }
  write(id + '-poses.png', sheet.toBuffer('image/png'));
  if (process.argv.includes('--proof')) continue;
  function clip(n, count, ticks = 2, loop = false, reverse = false, active = null, hold = false) {
    const list = [];
    for (let i = 0; i < count; i++) {
      let t = count === 1 ? 1 : i / (count - (loop ? 0 : 1));
      if (reverse) t = 1 - t;
      const { group, image, hurt, contact } = pose(n, t);
      list.push({
        group,
        image,
        hurt,
        hit: active && i >= active[0] && i <= active[1] ? contact : [],
        ticks: i === count - 1 && hold ? -1 : ticks,
      });
    }
    return list;
  }
  for (let id of common.keys()) {
    let list;
    if ([20, 21, 100, 105].includes(id)) list = clip('walk', 16, 2, true, id === 21 || id === 105);
    else if ([10, 40, 12, 47].includes(id)) list = clip('crouch', 5, 2, false, [12, 47].includes(id));
    else if (id === 11) list = clip('crouch', 1);
    else if ([41, 42, 43, 44, 45, 46, 110, 111, 115].includes(id)) list = clip('jump', 8, 3, true);
    else if (id >= 120 && id < 160)
      list = clip(
        id % 10 === 1 ? 'guardlow' : 'guard',
        id < 130 || (id >= 140 && id < 150) ? 5 : 1,
        2,
        false,
        id >= 140 && id < 150,
      );
    else if ([180, 181, 182, 183].includes(id)) list = clip('win', 12, 3, false, false, null, true);
    else if (id === 191) list = clip('intro', 17, 2);
    else if ([5110, 5150, 5160, 5170].includes(id))
      list = clip('down', 1, 3, false, false, null, id <= 5150);
    else if (id === 5120) list = clip('up', 10, 3);
    else if (id >= 5080 && id <= 5101) list = clip('down', 1, 3);
    else if (id >= 5050 && id < 5080) list = clip('tumble', 8, 2);
    else if (id >= 5000 || id === 170 || id === 175) list = clip('hit', 6, 2, false, id % 10 >= 5);
    else list = clip('stand', 16, 3, true);
    actions.set(id, list);
  }
  let moves = attacks(!bird);
  for (let [i, [n, count, active]] of [
    ['jab', 15, [5, 8]],
    ['cross', 18, [7, 10]],
    ['low', 19, [8, 11]],
    ['shot', 29],
    ['dash', 23, [10, 13]],
    ['rise', 37, [8, 19]],
  ].entries()) {
    let m = moves[i];
    m.name = (
      bird
        ? ['Talon', 'Wing Strike', 'Low Ember', 'Fire Plume', 'Phoenix Rush', 'Sun Ascension']
        : ['Claw', 'Palm Strike', 'Low Slash', 'Moon Arc', 'Fox Rush', 'Crescent Rise']
    )[i];
    if (m.shot) {
      m.shot.x = 59;
      m.shot.y = bird ? -68 : -61;
    }
    if (m.dash) m.dash = bird ? 8 : 10;
    actions.set(m.id, clip(n, count, 1, false, false, active, true));
  }
  function effect(i) {
    const c = createCanvas(182, 110),
      g = c.getContext('2d');
    g.translate(119, 55);
    for (let j = 0; j < 4; j++) {
      let r = 47 - j * 9 + 3 * cos((i * PI) / 2 + j);
      g.fillStyle = ice[j];
      g.beginPath();
      if (bird) {
        g.arc(0, 0, r, -PI * 0.58, PI * 0.58);
        for (let k = 0; k < 7; k++)
          g.lineTo(-(k % 2 ? 1.32 : 1.98) * r + 9 * sin(i + k), r * (0.82 - 0.27 * k));
      } else {
        g.arc(0, 0, r, -2.07, 2.07);
        g.quadraticCurveTo(r * 1.3, 0, -0.48 * r, -0.878 * r);
      }
      g.fill();
    }
    for (let j = 0; j < 11; j++) {
      g.fillStyle = ice[j % 3];
      g.beginPath();
      g.ellipse(-17 - ((i * 19 + j * 21) % 87), 33 * sin(2.42 * j + i), 11, 1.95, 0.08, 0, PI * 2);
      g.fill();
    }
    return c;
  }
  const fx = [];
  for (let i = 0; i < 4; i++) {
    sprites.push(raster(effect(i), 119, 55, 1001, i));
    fx.push({ group: 1001, image: i, ticks: 2, hurt: [[-23, -36, 42, 36]], hit: [[-23, -36, 42, 36]] });
  }
  actions.set(1001, fx);
  const stand = pose('stand', 0);
  for (let i of [0, 1]) {
    const size = i ? 120 : 25,
      c = createCanvas(size, size);
    c.getContext('2d').drawImage(
      stand.texture,
      550 - stand.l + (bird ? 6 : 15),
      550 - stand.top - (bird ? 363 : 334),
      100,
      100,
      0,
      0,
      size,
      size,
    );
    sprites.push(raster(c, 0, 0, 9000, i));
  }
  const palette = buildPalette([sprites[0], sprites[8], sprites.at(-6)], 246);
  palette.push(...ice.map((s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))));
  const encoded = sprites.map(({ data, ...s }) => ({
    ...s,
    pal: 0,
    png: encodeIndexedPng(s.w, s.h, quantize({ ...s, data }, palette), palette),
  }));
  console.log(
    await exportFighter(
      {
        id: 'fl_' + id,
        display: rig.name,
        author: 'Decision Crafters',
        scale: 0.28,
        sprites: encoded,
        palette,
        actions,
        moves,
        trail: bird ? [96, 32, 0] : [45, 16, 90],
        sounds: impactSounds(),
      },
      'kit/chars',
    ),
  );
}
