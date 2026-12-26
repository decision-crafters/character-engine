import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { rooftop } from './stage.mjs';
import { motion, combo } from './combo.mjs';
import { pngName } from '../../src/render.ts';

const dir = 'out/combo';
const { poses, strikes } = JSON.parse(readFileSync(dir + '/motion.json'));
const seq = JSON.parse(readFileSync(dir + '/frames/sequence.json'));
if (
  seq.clip !== combo.name ||
  seq.indices.length !== combo.frames ||
  seq.fps !== 60 ||
  poses.length !== combo.frames + 1
)
  throw Error('Build and render the complete combo before encoding.');
const canvas = createCanvas(1920, 1080),
  ctx = canvas.getContext('2d');
const fps = String(seq.fps);
const h264 = [
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '14',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
];
const quiet = ['-loglevel', 'error', '-y', '-nostdin'];
const encoder = spawn(
  'ffmpeg',
  [
    ...quiet,
    '-f',
    'rawvideo',
    '-pixel_format',
    'rgba',
    '-video_size',
    '1920x1080',
    '-framerate',
    fps,
    '-i',
    '-',
    ...h264,
    'renzo-combo.mp4',
  ],
  { cwd: dir, stdio: ['pipe', 'inherit', 'inherit'] },
);
const done = once(encoder, 'close');

function shadow(x, r, h, opacity) {
  ctx.fillStyle = 'rgba(27,18,48,' + opacity + ')';
  ctx.beginPath();
  ctx.ellipse(x, 517, r, h, 0, 0, Math.PI * 2);
  ctx.fill();
}
function ground(i) {
  const { left, right, air } = motion(i),
    p = poses[i];
  const mid = (p.bootLeft[0] + p.bootRight[0]) / 2;
  shadow(mid, 207 - air * 0.35, 14, 0.39 - air * 0.0025);
  shadow(mid, 178 - air * 0.45, 9, 0.29 - air * 0.002);
  for (const [foot, pos] of [
    [left, p.bootLeft],
    [right, p.bootRight],
  ]) {
    shadow(pos[0], 56, 6, 0.62 * Math.max(0, 1 - foot.lift / 23));
  }
  // Flecks kick away from the foot that actually touched down.
  for (const [tick, side, sign, strength] of [
    [39, 'Left', 1, 0.55],
    [151, 'Left', 1, 0.42],
    [187, 'Right', -1, 0.9],
    [223, 'Right', -1, 1],
    [223, 'Left', 1, 1],
    [266, 'Right', -1, 0.55],
    [295, 'Right', -1, 0.4],
  ]) {
    const t = (i - tick) / 22;
    if (t < 0 || t >= 1) continue;
    const x = poses[tick]['boot' + side][0] + sign * 31;
    for (let k = 0; k < 12; k++) {
      const d = ((k * 7) % 13) / 13,
        a = ((k * 11) % 17) / 17;
      const u = x + sign * (8 + strength * (34 + d * 88) * (1 - (1 - t) ** 2));
      const v = 518 - 4 * t * (1 - t) * (3 + 36 * a * a) * strength;
      ctx.fillStyle = 'rgba(255,229,191,' + (1 - t) * 0.84 + ')';
      ctx.beginPath();
      ctx.ellipse(u, v, (2 + d * 8) * (1 - t), (0.7 + 1.6 * a) * (1 - t), -sign * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
// Short tapered streaks in the wake of each hand. Keep the raw frames clear for editing.
function wake(i) {
  for (const { tick, hand } of strikes) {
    const age = i - tick;
    if (age < -6 || age > 6) continue;
    const key = 'fist' + hand;
    const [x, y] = poses[i][key],
      [x0, y0] = poses[i - 7][key];
    const span = Math.hypot(x - x0, y - y0);
    if (span < 20) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(y - y0, x - x0));
    ctx.globalAlpha = Math.min(1, span / 95) * (1 - Math.max(age, 0) / 7);
    for (const [dy, len, depth] of [
      [-19, 1, 3],
      [-24, 0.68, 1.25],
      [18, 0.84, 2.5],
      [23, 0.57, 1],
    ]) {
      const end = -span * len;
      const ink = ctx.createLinearGradient(end, 0, 0, 0);
      ink.addColorStop(0, 'rgba(255,51,17,0)');
      ink.addColorStop(0.54, '#ff8c35');
      ink.addColorStop(1, '#fffdd7');
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(end, dy * 1.25);
      ctx.quadraticCurveTo(end * 0.4, dy - depth * 1.7, 5, dy);
      ctx.quadraticCurveTo(end * 0.43, dy + depth * 1.7, end, dy * 1.25);
      ctx.fill();
    }
    ctx.restore();
  }
}
try {
  for (const i of seq.indices) {
    const img = await loadImage(dir + '/frames/' + pngName(i));
    ctx.drawImage(rooftop, 0, 0);
    ctx.save();
    ctx.translate(368, 27);
    ctx.scale(1.8, 1.8);
    ground(i);
    wake(i);
    ctx.drawImage(img, 0, 0, combo.page.width, combo.page.height);
    ctx.restore();
    if (!encoder.stdin.write(Buffer.from(canvas.data()))) await once(encoder.stdin, 'drain');
  }
} finally {
  encoder.stdin.end();
}
if ((await done)[0] !== 0) throw Error('Video encoding failed');
const encode = (...args) =>
  execFileSync('ffmpeg', [...quiet, '-i', 'renzo-combo.mp4', ...args], { cwd: dir, stdio: 'inherit' });
encode('-vf', 'setpts=3*PTS', '-r', '20', '-fps_mode', 'cfr', ...h264, 'renzo-slow.mp4');
encode(
  '-filter_complex',
  'fps=30,scale=800:450:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  '-loop',
  '0',
  'renzo-combo.gif',
);
