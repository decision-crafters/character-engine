import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readSff, writeSff, type SffSprite } from '../exporters/mugen/sff.ts';
import type { RGB } from '../exporters/mugen/png.ts';

export const moves = [
  { id: 'threshold', input: 'D+x', action: 220, poses: [0, 3, 5, 7, 9, 11, 13, 15, 17, 18, 19, 20] },
  { id: 'toll', input: 'D+y', action: 230, poses: [0, 4, 7, 10, 13, 15, 16, 17, 19, 20, 22, 24] },
  {
    id: 'borrowed-time',
    input: 'D+z',
    action: 3000,
    poses: [0, 8, 14, 21, 28, 35, 41, 46, 49, 52, 57, 63],
  },
];
const phases = ['anticipation', 'active', 'recovery'];
export function validateWarden(input: unknown) {
  const data = input as { mechanics?: unknown };
  const plan = (data?.mechanics ?? input) as {
    format: string;
    mode: string;
    fighters: {
      warden?: {
        rules: {
          gimmicks?: {
            support: string;
            moves: Array<{
              id: string;
              input: string;
              phases: Array<{ phase: string; fighterFrames: number; effectFrames: number }>;
            }>;
          };
        };
      };
    };
  };
  const rule = plan?.fighters?.warden?.rules?.gimmicks;
  if (
    plan?.format !== 'combat-mechanics/1' ||
    plan.mode !== 'custom' ||
    rule?.support !== 'ikemen-kit' ||
    rule.moves.length !== moves.length ||
    Object.keys(plan.fighters.warden!.rules).length !== 1
  )
    throw new Error('Expected a reviewed Last Warden plan');
  for (const move of moves) {
    const item = rule.moves.find((r) => r.id === move.id);
    if (
      item?.input !== move.input ||
      item.phases.length !== 3 ||
      !item.phases.every(
        (p, i) => p.phase === phases[i] && p.fighterFrames === 4 && p.effectFrames === 4,
      )
    )
      throw new Error('Incompatible frame plan for ' + move.id);
  }
}

const tau = 2 * Math.PI;
// Local axes are at the feet. The character's localcoord scale is .22.
export function effect(index: number, tick: number) {
  const canvas = createCanvas(920, 640),
    c = canvas.getContext('2d');
  const t = tick / 11,
    peak = Math.sin((Math.PI * (tick + 1)) / 13);
  c.translate(300, 526);
  const color = ['#bd80ff', '#35f5ff', '#ffb533'][index];
  c.globalAlpha = Math.min(1, peak * 1.7);
  c.lineCap = 'round';
  c.shadowColor = color;
  c.shadowBlur = 13;
  function ring(r: number, ratio = 1, start = 0, extent = tau, width = 6, ink = color) {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(0, 0, r, r * ratio, 0, start, start + extent);
    c.stroke();
  }
  function line(x: number, y: number, a: number, b: number, width = 5, ink = '#fff8dc') {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  }
  if (index === 0) {
    const w = 14 + 173 * peak;
    c.translate(15, -247);
    for (const side of [-1, 1]) {
      const x = side * w;
      line(x, 240, x, -170, 12, color);
      line(x, 240, x, -170, 3);
      line(x, -170, 0, -260, 10, color);
      line(x, -170, 0, -260, 3);
      for (let j = 0; j < 9; j++) {
        const y = 218 - ((j * 47 + tick * 25) % 360);
        line(x - 15 * side, y, x - 42 * side, y - 42, 4, color);
      }
    }
    c.translate(0, 242);
    ring(w + 50, 0.17, 0, tau, 9);
  } else if (index === 1) {
    c.translate(170 + Math.max(0, tick - 3) * 50, -144);
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(-j * 48, 0);
      const r = (45 + peak * 113) * (1 - 0.18 * j);
      ring(r, 0.95, -1.32, 2.64, 17 - j * 4);
      ring(r, 0.95, -1.27, 2.54, 4, 'white');
      c.restore();
    }
    for (let j = 0; j < 12; j++) {
      const x = ((j * 77 + tick * 29) % 220) - 190,
        y = Math.cos(j * 43) * peak * 108;
      line(x, y, x - 22 - tick * 6, y, 3 + (j % 4), color);
    }
  } else {
    c.translate(35, -228);
    const r = 147 + peak * 84;
    ring(r, 1, 0, tau, 10);
    ring(r - 15, 1, 0, tau, 3, '#ffedb1');
    ring(r + 13, 1, -t * tau, Math.PI, 5, '#fffced');
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12);
      line(0, r - 22, 0, r - (i % 3 === 0 ? 56 : 37), i % 3 === 0 ? 10 : 5);
    }
    c.rotate(-t * tau * 1.5);
    line(0, 0, 0, -r * 0.82, 9);
    line(0, 0, r * 0.46, r * 0.24, 8, color);
    ring(14, 1, 0, tau, 7, 'white');
  }
  return canvas;
}

// Reuse the illustrated rig poses and their original Clsn2 boxes. The extra
// material pass and lighting are baked into body frames.
async function body(source: Buffer, index: number, frame: number) {
  const img = await loadImage(source);
  const canvas = createCanvas(img.width, img.height),
    ctx = canvas.getContext('2d');
  const t = frame / 11,
    amount = Math.sin(Math.PI * t);
  const hue = ['#dc9cff', '#78ffff', '#ffe08a'][index];
  ctx.shadowColor = hue;
  ctx.shadowBlur = 12 + amount * 12;
  ctx.globalAlpha = index === 0 ? 1 - 0.85 * amount : 1;
  ctx.drawImage(img, 0, 0);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 6;
  ctx.globalCompositeOperation = 'source-atop';
  const grad = ctx.createLinearGradient(0, 0, 0, img.height);
  const center = 0.12 + 0.75 * t;
  grad.addColorStop(center - 0.1, 'transparent');
  grad.addColorStop(center, hue);
  grad.addColorStop(center + 0.1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, img.width, img.height);
  return canvas.encode('png');
}

export async function buildWardenArt(bytes: Buffer, air: string) {
  const { sprites, pals, ver } = readSff(bytes);
  if (
    ver !== '2.010' ||
    pals.length !== 1 ||
    pals[0].n !== 256 ||
    sprites.some((s) => s.format !== 12 || s.pal !== 0 || !s.data.length || s.group >= 21000) ||
    /\[Begin Action 34\d\d\]/i.test(air)
  )
    throw new Error('Expected original Vesper RGBA kit');
  const offset = bytes.readUInt32LE(52) + bytes.readUInt32LE(bytes.readUInt32LE(44) + 8);
  const colors: RGB[] = Array.from({ length: 256 }, (_, i) => [
    bytes[offset + i * 4],
    bytes[offset + i * 4 + 1],
    bytes[offset + i * 4 + 2],
  ]);
  const out: SffSprite[] = sprites.map((s) => ({ ...s, format: 12, png: s.data }));
  const frames = new Map<string, Buffer>();
  for (const [i, move] of moves.entries()) {
    const group = 21000 + i * 2,
      action = 3400 + i * 10;
    const src = air.split('[Begin Action ' + move.action + ']')[1]?.split('[Begin Action')[0] ?? '';
    const elements = [
      ...src
        .replace(/^ *Clsn1[^\n]*\n/gm, '')
        .matchAll(/(Clsn2: \d+\n(?: *Clsn2\[\d+\] = [^\n]+\n)+)(\d+), (\d+), 0, 0, 1$/gm),
    ];
    let motion = '\n[Begin Action ' + action + ']\n',
      fx = '\n[Begin Action ' + (action + 1) + ']\n';
    for (const [j, pose] of move.poses.entries()) {
      const elem = elements[pose];
      if (!elem) throw new Error('Missing pose ' + move.action + '/' + pose);
      const s = sprites.find((item) => item.group === Number(elem[2]) && item.image === Number(elem[3]));
      if (!s) throw new Error('Missing source sprite');
      const png = await body(s.data, i, j);
      const glow = await effect(i, j).encode('png');
      const prefix = 'warden/' + move.id + '/' + phases[Math.floor(j / 4)] + '/';
      for (const [type, buffer] of [
        ['fighter', png],
        ['effect', glow],
      ] as const) {
        frames.set(prefix + type + '-0' + ((j % 4) + 1) + '.png', buffer);
      }
      out.push(
        { ...s, png, format: 12, group, image: j },
        {
          png: glow,
          format: 12,
          group: group + 1,
          image: j,
          w: 920,
          h: 640,
          axisX: 300,
          axisY: 526,
          pal: 0,
        },
      );
      if (i > 0 && j >= 4 && j < 8) {
        const box = i === 1 ? [70, -215, Math.min(600, 285 + (j - 4) * 105), -6] : [40, -351, 346, -83];
        motion += 'Clsn1: 1\n Clsn1[0] = ' + box.join(', ') + '\n';
      }
      motion += elem[1] + group + ', ' + j + ', 0, 0, 4\n';
      fx += group + 1 + ', ' + j + ', 0, 0, 4\n';
    }
    air += motion + fx;
  }
  return { sff: writeSff(out, [{ ...pals[0], colors }]), air, frames };
}
