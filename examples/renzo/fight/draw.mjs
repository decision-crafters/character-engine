import { createCanvas } from '@napi-rs/canvas';
import { rooftop } from '../stage.mjs';
import { actor, shots, hits, clock, scale, health, specials, clamp, curve, floor } from './round.mjs';
import { sprite, hand } from './sprites.mjs';
export const canvas = createCanvas(1920, 1080);
const g = canvas.getContext('2d');
const ink = '#10132d',
  white = '#fff9dd',
  accent = ['#ff5928', '#00def9'],
  light = ['#ffda55', '#82ffff'];
const tau = 2 * Math.PI;
function poly(color, ...p) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
  g.closePath();
  g.fill();
}
function oval(x, y, a, b, c) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, tau);
  g.fill();
}
function glow(x, y, r, c) {
  const color = g.createRadialGradient(x, y, 0, x, y, r);
  color.addColorStop(0, white);
  color.addColorStop(0.26, c + 'bb');
  color.addColorStop(1, c + '00');
  oval(x, y, r, r, color);
}
function text(label, x, y, size, color = white, align = 'center', stroke = 0) {
  g.save();
  g.translate(x, y);
  g.transform(1, 0, -0.16, 1, 0, 0);
  g.font = '900 ' + size + 'px "DejaVu Sans",sans-serif';
  g.textAlign = align;
  g.lineJoin = 'round';
  if (stroke) {
    g.strokeStyle = ink;
    g.lineWidth = stroke;
    g.strokeText(label, 0, 0);
  }
  g.fillStyle = color;
  g.fillText(label, 0, 0);
  g.restore();
}
function panel(x, y, w, h, c) {
  poly(c, x + 10, y, x + w + 10, y, x + w, y + h, x, y + h);
}
function hud(t) {
  for (const s of [0, 1]) {
    g.save();
    if (s) {
      g.translate(1920, 0);
      g.scale(-1, 1);
    }
    const level = health(t, s),
      lag = health(t - 20, s);
    poly(ink, 46, 68, 870, 68, 893, 119, 78, 119);
    poly('#454561', 62, 74, 862, 74, 879, 112, 84, 112);
    g.save();
    g.beginPath();
    g.moveTo(62, 74);
    g.lineTo(862, 74);
    g.lineTo(879, 112);
    g.lineTo(84, 112);
    g.closePath();
    g.clip();
    for (const [hp, c] of [
      [lag, '#ffdfd8'],
      [level, accent[s]],
    ]) {
      g.fillStyle = c;
      g.fillRect(880 - 8.2 * hp, 74, 825, 39);
    }
    g.fillStyle = '#ffffff58';
    g.fillRect(45, 74, 836, 12);
    for (let i = 1; i < 10; i++)
      poly('#14193866', 870 - i * 81, 74, 873 - i * 81, 74, 889 - i * 81, 113, 886 - i * 81, 113);
    g.restore();
    panel(80, 122, 178, 24, ink);
    for (let i = 0; i < 3; i++)
      panel(87 + 55 * i, 127, 49, 13, level <= 100 - i * 24 ? light[s] : '#383959');
    g.restore();
    const edge = s ? 1836 : 84,
      align = s ? 'right' : 'left';
    text(s ? 'RENZO  /  TIDE' : 'RENZO  /  SOL', edge, 60, 36, white, align, 7);
    const special = specials.find(([a, b, side]) => side === s && t >= a && t <= b);
    if (special) {
      const x = s ? 1455 : 68;
      g.save();
      g.globalAlpha = clamp(Math.min(t - special[0], special[1] - t) / 5);
      panel(x, 181, 390, 66, ink);
      panel(x, 243, 390, 5, accent[s]);
      text(special[3], x + 198, 228, 37, light[s]);
      g.restore();
    }
  }
  poly(ink, 876, 50, 1044, 50, 1009, 138, 911, 138);
  poly('#53577a', 885, 56, 1035, 56, 1004, 131, 916, 131);
  poly(ink, 891, 59, 1029, 59, 1001, 127, 919, 127);
  text(String(60 - Math.floor(Math.max(0, Math.min(t, 1089) - 92) / 60)), 960, 115, 59);
  text('ROUND  1', 960, 42, 22, white, 'center', 5);
  const call =
    t < 49
      ? 'ROUND 1'
      : t >= 52 && t < 94
        ? 'FIGHT'
        : t >= 1101 && t < 1169
          ? 'K.O.'
          : t >= 1177
            ? 'SOL WINS'
            : '';
  if (call) {
    const end = t >= 1177,
      ko = t >= 1101;
    const start = end ? 1177 : ko ? 1101 : t >= 52 ? 52 : 0;
    g.save();
    g.translate(960, end ? 242 : ko ? 353 : 496);
    const k = 1 + 0.38 * (1 - clamp((t - start) / 8)) ** 2;
    g.scale(k, k);
    const size = end ? 94 : ko ? 192 : t >= 52 ? 158 : 116;
    text(call, -7, 15, size, '#c62b22', 'center', 20);
    text(call, 0, 0, size, ko && !end ? '#ffe960' : white, 'center', 14);
    g.restore();
  }
}
function dust(t, a) {
  const { x, lift, side } = a;
  oval(x, floor, 306 - lift * 0.22, 22, lift > 50 ? '#17163245' : '#17163286');
  if (lift < 12) oval(x, floor, 260, 12, '#120f2e55');
  for (const f of side ? [336, 864, 1139, 1157] : [320, 459, 518, 681, 970, 1126]) {
    const p = (t - f) / 22;
    if (p < 0 || p >= 1) continue;
    for (let j = 0; j < 22; j++) {
      const s = j % 2 ? 1 : -1,
        dx = actor(f, side).x + s * (86 + p * (126 + j * 8));
      oval(dx, 948 - 4 * p * (1 - p) * (12 + ((j * 3) % 47)), 4 + 12 * p, 4 * (1 - p), '#ffedb79a');
    }
  }
}
async function fighter(a, alpha = 1) {
  const { tex, dx, dy } = await sprite(a);
  g.save();
  g.globalAlpha = alpha;
  g.translate(a.x, floor - a.lift);
  g.scale(a.dir, 1);
  g.drawImage(tex, dx, dy, (tex.width * scale) / 2, (tex.height * scale) / 2);
  g.restore();
}
function orb(x, y, r, side, t, tail = 0) {
  const c = accent[side],
    l = light[side];
  g.save();
  g.translate(x, y);
  g.scale(side ? -1 : 1, 1);
  if (tail) {
    for (let i = -3; i <= 3; i++) {
      const d = i * r * 0.22;
      poly(
        i % 2 ? l : c,
        -tail * (0.78 + 0.23 * Math.sin(i * 25 + t * 0.8)),
        d * 1.3,
        0,
        d - 12,
        0,
        d + 12,
      );
    }
  }
  glow(0, 0, 2.2 * r, c);
  for (let j = 0; j < 4; j++) {
    g.rotate(t * 0.05 + 1.2);
    g.lineWidth = 3 + j;
    g.beginPath();
    g.ellipse(0, 0, r * 1.14, r * 0.7, j, 0, 4.1);
    g.strokeStyle = j % 2 ? l : white;
    g.stroke();
  }
  oval(0, 0, r * 0.85, r * 0.85, l);
  oval(0, 0, r * 0.68, r * 0.68, white);
  g.restore();
}
function powers(t) {
  for (const b of shots) {
    const { side, start, end, to } = b;
    if (t < start - 30 || t > end) continue;
    const a = actor(t, side),
      [x, y] = hand(start, side),
      p = clamp((t - start) / (end - start));
    const wind = clamp(1 + (t - start) / 30);
    const from = clamp(1 + (t - start) / 11);
    const u = t < start ? a.x + a.dir * 112 : x;
    orb(
      u + (x - u) * from + p * (to - x),
      y + 95 * (1 - from) + (start === 478 ? 130 * Math.sin(p * 3.14159) : 0),
      6 + wind * 53,
      side,
      t,
      Math.min(245, p * 850),
    );
  }
  for (const [tick, side] of [
    [289, 0],
    [636, 1],
    [1089, 0],
  ]) {
    const age = t - tick;
    if (age < -23 || age > 25) continue;
    const s = actor(t, side);
    const [x, y] = hand(t, side, 'Right');
    const strength = tick === 1089 ? 1.5 : 1;
    const r = strength * (20 + clamp((age + 23) / 18) * 31) * (1 - clamp((age - 7) / 18));
    if (age > -6) {
      g.save();
      g.translate(x, y);
      g.scale(s.dir, 1);
      for (let j = 0; j < 8; j++) {
        g.beginPath();
        g.moveTo(j * 7, 0);
        g.quadraticCurveTo(108 + j * 9, 176, -120 + j * 15, Math.min(444, 948 - y));
        g.quadraticCurveTo(65 + j * 8, 161, 0, 0);
        g.fillStyle = j % 2 ? light[side] + 'a0' : accent[side] + '90';
        g.fill();
      }
      g.restore();
    }
    if (r > 0) orb(x, y, r, side, t);
  }
}
function impact(h, age) {
  const { tick, side, damage, name } = h;
  const block = damage <= 2,
    clash = name === 'Clash';
  const right = ['Cross', 'Launcher', 'Riptide', 'Solar rise'].includes(name) || tick === 915;
  let [x, y] = hand(tick, side, right ? 'Right' : 'Left');
  x += (side ? -1 : 1) * 41;
  if (tick === 429) [x, y] = [617, 541];
  if (clash) [x, y] = [960, 541];
  const size = clash ? 2.25 : damage >= 18 ? 1.85 : block ? 0.91 : 1.18;
  const p = age / (14 + h.stop);
  const c = block ? '#23dafa' : '#ff7523',
    l = block ? '#abffff' : '#ffed67';
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.globalAlpha = 1 - p;
  glow(0, 0, 130 * (1 + p), c);
  for (let j = 0; j < 21; j++) {
    const a = j * 2.399;
    const d = (40 + ((j * 43) % 114)) * (1 + p * 0.95);
    g.save();
    g.rotate(a);
    const r = d * p;
    poly(j % 3 === 0 ? white : j % 2 ? l : c, r, 0, r + 16, -7 * (1 - p), d, 0, r + 14, 6 * (1 - p));
    g.restore();
  }
  if (p < 0.6) {
    g.rotate(age * 0.035);
    for (let j = 0; j < 9; j++) {
      g.rotate(tau / 9);
      poly(white, -12, -11, 93 * (1 - p), 0, -12, 11);
    }
  }
  g.beginPath();
  g.arc(0, 0, 30 + 154 * p, 0, tau);
  g.lineWidth = 7 * (1 - p);
  g.strokeStyle = l;
  g.stroke();
  g.restore();
}

export async function draw(i) {
  const t = clock[i],
    actors = [actor(t, 0), actor(t, 1)];
  const fx = hits.find((h) => i >= h.frame && i < h.frame + h.stop + 14);
  const age = fx ? i - fx.frame : 0;
  const zoom = curve(t, [
    [0, 1.07],
    [80, 1],
    [149, 1.07],
    [289, 1.11],
    [365, 1],
    [674, 1],
    [778, 1.05],
    [820, 1],
    [951, 1],
    [1058, 1.1],
    [1089, 1.15],
    [1139, 1],
    [1247, 1.055],
  ]);
  const shake = fx ? (fx.damage >= 18 ? 14 : 7) * (1 - age / (14 + fx.stop)) : 0;
  const focus = clamp(((actors[0].x + actors[1].x) / 2 - 960) / 400);
  g.fillStyle = ink;
  g.fillRect(0, 0, 1920, 1080);
  g.save();
  g.translate(
    960 - (zoom - 1) * 740 * focus + shake * Math.sin(age * 2.7),
    560 + shake * Math.cos(age * 2.8),
  );
  g.scale(zoom, zoom);
  g.translate(-960, -560);
  g.drawImage(rooftop, -16, -16, 1952, 1112);
  const dim = curve(t, [
    [0, 0],
    [699, 0],
    [752, 0.42],
    [790, 0],
    [1048, 0],
    [1086, 0.56],
    [1118, 0],
  ]);
  if (dim) {
    g.fillStyle = 'rgba(24,9,51,' + dim + ')';
    g.fillRect(0, 0, 1920, 1080);
  }
  for (const a of actors) dust(t, a);
  for (const a of actors) {
    if (Math.abs(actor(t - 1, a.side).x - a.x) > 8) {
      for (let k = 3; k >= 1; k--) await fighter(actor(t - 3 * k, a.side), 0.36 - 0.085 * k);
    }
  }
  const front =
    (t >= 192 && t < 240) || (t >= 355 && t < 517) || (t >= 562 && t < 685) || (t >= 839 && t < 947)
      ? 1
      : 0;
  await fighter(actors[1 - front]);
  await fighter(actors[front]);
  powers(t);
  if (fx) impact(fx, age);
  g.restore();
  hud(t);
}
