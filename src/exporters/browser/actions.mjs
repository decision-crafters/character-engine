import { createCanvas, loadImage } from '@napi-rs/canvas';
const attacks = [200, 210, 220, 230, 1000, 3100];
const required = [0, 11, 20, 21, 41, 44, 130, 180, ...attacks, 3000, 3010, 5000, 5050, 5110, 5120];
export function parse(air, cns) {
  air = air.replaceAll('\r', '');
  cns = cns.replaceAll('\r', '');
  const acts = {};
  for (const part of air.split('[Begin Action ').slice(1)) {
    const id = +part.split(']')[0];
    if (![...required, 900].includes(id)) continue;
    const frames = [];
    let box = null,
      hurt = [];
    for (const line of part.trim().split('\n')) {
      if (/Clsn1\[/.test(line)) box = line.split('=')[1].split(',').map(Number);
      if (/Clsn2\[/.test(line)) hurt.push(line.split('=')[1].split(',').map(Number));
      if (!/^\d+,/.test(line)) continue;
      const [g, k, x, y, t] = line.split(',').map(Number);
      if (
        ![g, k, x, y, t].every(Number.isInteger) ||
        x ||
        y ||
        t > 3600 ||
        t < -1 ||
        frames.length + t > 12000
      )
        throw Error('Unsupported AIR cel or duration');
      for (let j = 0; j < Math.max(1, t); j++) frames.push({ key: g + ':' + k, box, hurt });
      box = null;
      hurt = [];
    }
    const state = cns.split('[Statedef ' + id + ']')[1]?.split('[Statedef')[0] || '';
    const hits = [
      ...state.matchAll(/type = HitDef\s+trigger1 = Time = (\d+)[\s\S]*?damage = (\d+),/g),
    ].map((m) => [+m[1], +m[2]]);
    for (const [t] of hits) if (!frames[t]?.box) throw Error('unmatched hit ' + id + ' ' + t);
    const bind = state.match(/TargetBind\s+trigger1 = NumTarget && Time = \[(\d+),(\d+)\]/);
    const vel = state.match(/IfElse\(P2Dist X > (\d+), (\d+), 0\)/);
    // Retain collision data for all 60 ticks per second and show the contact poses exactly.
    for (let i = 1; i < frames.length; i += 2)
      if ([3100, 1000, 3000, 180, 900].includes(id) && !frames[i].box) frames[i].key = frames[i - 1].key;
    acts[id] = {
      frames,
      hits,
      bind: bind ? [+bind[1], +bind[2]] : null,
      vel: vel ? [+vel[1], +vel[2]] : null,
    };
  }
  for (const id of required) {
    if (!acts[id]?.frames.length) throw Error('Missing AIR action ' + id);
    for (const frame of acts[id].frames) {
      for (const box of [...frame.hurt, ...(frame.box ? [frame.box] : [])])
        if (box.length !== 4 || !box.every(Number.isFinite)) throw Error('Invalid box in ' + id);
    }
  }
  for (const id of attacks) if (!acts[id].hits.length) throw Error('Missing HitDef for ' + id);
  return acts;
}
export async function encode(sprite) {
  if (!sprite) throw Error('Missing required sprite');
  const im = await loadImage(sprite.png),
    c = createCanvas(im.width, im.height);
  c.getContext('2d').drawImage(im, 0, 0);
  const data = c.toBuffer('image/webp', 87);
  c.width = 1;
  return [sprite.x, sprite.y, data.toString('base64')];
}
