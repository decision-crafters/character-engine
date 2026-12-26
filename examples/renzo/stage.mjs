// Original twilight practice rooftop. Static so the only motion is the character.
import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';
const w = 1920,
  h = 1080,
  c = createCanvas(w, h),
  g = c.getContext('2d');
let seed = 57;
const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const rect = (col, x, y, w, h) => {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
};
const path = (col, pts) => {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fill();
};
const oval = (col, x, y, a, b) => {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
  g.fill();
};
const grad = (y0, y1, ...colors) => {
  let l = g.createLinearGradient(0, y0, 0, y1);
  colors.forEach((s, i) => l.addColorStop(i / (colors.length - 1), s));
  return l;
};
rect(grad(0, 840, '#62679f', '#b996bb', '#f5b6a4', '#ffd694'), 0, 0, w, h);
const halo = g.createRadialGradient(1634, 308, 96, 1634, 308, 540);
halo.addColorStop(0, '#ffcf97ab');
halo.addColorStop(1, '#ffc68500');
rect(halo, 950, 0, 970, 860);
oval('#fff1bd', 1634, 308, 123, 123);
for (let i = 0; i < 35; i++) {
  let x = rng() * 2330 - 315,
    y = rng() ** 1.25 * 531,
    width = rng() * 520 + 100,
    a = 2 + 19 * rng();
  path(y < 260 ? '#ffe6d038' : '#ffd3a78c', [
    x,
    y,
    x + width * 0.24,
    y - a * 0.3,
    x + width * 0.3,
    y - a * 0.2,
    x + width * 0.5,
    y - a,
    x + width * 0.6,
    y - a * 0.8,
    x + width * 0.7,
    y - a * 0.6,
    x + width,
    y - a * 0.35,
    x + width * 0.74,
    y,
    x + width * 0.22,
    y + a * 0.26,
  ]);
}
for (let side of [0, 1]) {
  g.save();
  if (side) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  path(
    '#66619445',
    [
      0, 67, 83, 80, 188, 134, 243, 128, 289, 149, 320, 147, 372, 180, 494, 199, 523, 215, 120, 209, 283,
      219, 385, 238, 0, 242,
    ],
  );
  path(
    '#efb9bb8a',
    [0, 229, 213, 222, 324, 239, 409, 236, 506, 249, 546, 261, 167, 261, 56, 270, 0, 270],
  );
  path('#f9c7ae90', [0, 363, 200, 359, 389, 375, 493, 390, 308, 388, 448, 400, 0, 400]);
  g.restore();
}
for (let i = 0; i < 3; i++) {
  let row = [0, 860];
  for (let x = 0; x <= 1980; x += 24) {
    const y =
      516 +
      i * 75 +
      Math.sin(x * 0.009 + i * 1.5) * 42 +
      Math.sin(x * 0.017 + i * 2) * 16 +
      22 * rng() -
      (60 * Math.abs(x - 930)) / 930;
    row.push(x, y);
  }
  row.push(1980, 858);
  path(['#a5738b70', '#8b678688', '#70598488'][i], row);
}
for (let i = 0; i < 3; i++) {
  let x = -20;
  while (x < 1920) {
    const a = 24 + rng() * 78,
      b = (-1 + Math.abs(x - 900) / 900) * 90;
    const top = Math.round(583 + i * 102 - rng() * (125 - 14 * i) - b);
    const front = ['#aa7890', '#81618b', '#564974'][i],
      side = ['#c08996', '#946d8c', '#65517a'][i];
    const px = x + a * 0.68;
    rect(front, x, top, a, 850 - top);
    rect(side, px, top, a * 0.32, 850 - top);
    if (rng() > 0.42) rect(front, x + a * 0.15, top - 4 - rng() * 16, a * 0.31, 24);
    if (rng() > 0.75) rect(front, x + a * 0.5, top - 34, 2, 34);
    for (let y = top + 13; y < 812; y += 16)
      for (let col = x + 7; col < px - 5; col += 11)
        if (rng() > 0.57) rect(rng() > 0.65 ? '#ffe49899' : '#ffe3c32d', col, y, 6, 4);
    x += a + Math.floor(rng() * 6);
  }
}
for (let x of [103, 1811]) {
  rect('#423e6a', x, 318, 10, 523);
  rect('#67527a', x + 10, 318, 4, 523);
  for (let y of [330, 377, 529]) {
    rect('#464069', x - 51, y, 112, 8);
    for (let z of [-43, 39]) rect('#464069', x + z, y - 12, 8, 12);
  }
  for (let y of [330, 377]) {
    g.beginPath();
    g.moveTo(x + 40, y - 11);
    g.quadraticCurveTo(x + 300, y + 215, x + 680, y + 100);
    g.moveTo(x - 44, y - 11);
    g.quadraticCurveTo(x - 360, y + 195, x - 841, y + 90);
    g.strokeStyle = '#3c31558a';
    g.lineWidth = 3;
    g.stroke();
  }
}
rect('#463e69', 0, 797, w, 46);
rect('#ffcdad', 0, 794, w, 4);
for (let x = 0; x < 1950; x += 139) {
  rect('#383458', x, 696, 8, 109);
  rect('#dda4a0', x + 8, 697, 2, 103);
}
rect('#423659', 0, 695, w, 9);
rect('#f9bb9c', 0, 692, w, 3);
rect('#48385e', 0, 753, w, 4);
rect(grad(832, 1080, '#b38ca0', '#81799d', '#736f94', '#454b71'), 0, 832, w, 248);
for (let x = -4000; x < 5980; x += 635) {
  const ix = 960 + (x - 960) * 0.29;
  path('#30295372', [ix, 832, x, 1080, x + 6, 1080, ix + 2, 832]);
  path('#e9bee951', [ix + 2, 832, x + 6, 1080, x + 10, 1080, ix + 3, 832]);
}
for (let y of [855, 893, 946, 1035]) {
  rect('#30285080', 0, y, w, 3);
  rect('#efc2bd4a', 0, y + 3, w, 2);
}
rect('#8780b326', 0, 0, w, 1080);
oval('#2a204879', 830, 959, 520, 32);
oval('#221c3d70', 848, 955, 463, 18);
for (let x of [468, 1189]) {
  oval('#15152db0', x, 956, 136, 12);
  oval('#17172fbb', x, 955, 107, 6);
}
fs.writeFileSync('out/rooftop.png', c.toBuffer('image/png'));
