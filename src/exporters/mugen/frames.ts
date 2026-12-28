// Import a trusted Three-Fighter render directory, without loading its scripts.
import { readFile } from 'node:fs/promises';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
import { encodeIndexedPng, decodeIndexedPng, type RGB } from './png.ts';
import type { Fighter, Move, Cel, Box } from './types.ts';
import { projectileSprites } from './projectile.ts';
import { commonActions } from './validate.ts';

interface Frame {
  image: number;
  axis: [number, number];
  size: [number, number];
  sprite: string;
  bones?: { handl?: [number, number] };
  boxes: { c1: Box[]; c2: Box[] };
}
interface Clip {
  name: string;
  group: number;
  action?: number | number[];
  loop: boolean;
  frames: Frame[];
  damage?: number;
  launch?: Move['launch'];
  projectile?: { tick: number; speed: number; damage: number };
}
interface Render {
  character?: { name: string };
  ikemen?: { scale?: number; portrait?: string; throwAnchors?: Fighter['throwAnchors'] };
  palette: RGB[];
  moves: Clip[];
}

export async function fromFrames(file: string, override?: string) {
  const m: Render = JSON.parse(await readFile(file, 'utf8'));
  const root = dirname(resolve(file));
  async function asset(name: string) {
    const path = resolve(root, name),
      rel = relative(root, path);
    if (isAbsolute(rel) || rel.startsWith('..') || !name.endsWith('.png'))
      throw Error('Expected local PNG');
    return readFile(path);
  }
  const id = override ?? m.character?.name;
  if (!id) throw Error('Specify a fighter --id');
  const f: Fighter = {
    id,
    display: id,
    author: 'Decision Crafters',
    scale: m.ikemen?.scale ?? 1,
    sprites: [],
    throwAnchors: m.ikemen?.throwAnchors,
    palette: m.palette,
    actions: new Map(),
    moves: [],
  };
  for (const clip of m.moves) {
    const cels: Cel[] = [];
    for (const frame of clip.frames) {
      const {
        image,
        axis: [axisX, axisY],
        size: [w, h],
        boxes,
      } = frame;
      f.sprites.push({
        group: clip.group,
        image,
        axisX,
        axisY,
        w,
        h,
        png: await asset(frame.sprite),
        pal: 0,
      });
      cels.push({ group: clip.group, image, ticks: 1, hurt: boxes.c2, hit: boxes.c1 });
    }
    const ids = clip.action ?? (clip.group === 20 ? [20, 21] : clip.group);
    for (const action of Array.isArray(ids) ? ids : [ids]) {
      if (f.actions.has(action) || !cels.length) throw Error('Duplicate or empty action ' + action);
      const seq = cels.map((c) => ({ ...c }));
      if (!clip.loop && ((action >= 200 && action < 5000) || [180, 5110, 5150].includes(action)))
        seq.at(-1)!.ticks = -1;
      f.actions.set(action, seq);
      let shot: Move['shot'];
      if (clip.projectile) {
        const { tick, speed } = clip.projectile;
        const hand = clip.frames[tick]?.bones?.handl;
        if (
          action < 200 ||
          action >= 3000 ||
          !Array.isArray(hand) ||
          !hand.every(Number.isFinite) ||
          hand.length !== 2 ||
          clip.launch ||
          clip.loop ||
          seq.some((c) => c.hit.length)
        )
          throw Error('Expected a grounded projectile cast with a handl origin at release');
        const group = 6000 + action;
        if (f.actions.has(group) || m.moves.some((c) => c.group === group))
          throw Error('Projectile group conflict ' + group);
        const sprites = projectileSprites(group, f.palette);
        const box: Box[] = [[-13, -13, 13, 13]];
        f.actions.set(
          group,
          sprites.map(({ image }) => ({ group, image, hurt: box, hit: box, ticks: 3 })),
        );
        f.sprites.push(...sprites);
        shot = {
          action: group,
          tick,
          speed,
          x: Math.round(hand[0] * f.scale),
          y: Math.round(hand[1] * f.scale),
        };
      }
      if (action >= 200 && action < 5000 && (shot || seq.some((c) => c.hit.length))) {
        f.moves.push({
          id: action,
          button: '',
          name: clip.name,
          shot,
          damage: clip.projectile?.damage ?? clip.damage ?? (clip.launch ? 85 : 45),
          launch: clip.launch ?? undefined,
          special: !!shot || !!clip.launch || action >= 1000,
        });
      }
    }
  }
  f.moves.sort((a, b) => a.id - b.id).forEach((m, i) => (m.button = 'xyzabc'[i] ?? ''));
  const idle = f.actions.get(0)?.[0];
  if (!idle || !m.ikemen?.portrait) throw Error('Expected idle action 0 and ikemen.portrait');
  const small = await asset(m.ikemen.portrait);
  const { idx, w, h } = decodeIndexedPng(small);
  if (w !== 25 || h !== 25) throw Error('Expected a 25x25 portrait');
  const large = Uint8Array.from(
    { length: 120 * 120 },
    (_, i) =>
      idx[Math.floor((Math.floor(i / 120) * 25) / 120) * 25 + Math.floor(((i % 120) * 25) / 120)],
  );
  for (const [image, size, png] of [
    [0, 25, small],
    [1, 120, encodeIndexedPng(120, 120, large, m.palette)],
  ] as const) {
    f.sprites.push({ group: 9000, image, w: size, h: size, png, axisX: 0, axisY: 0, pal: 0 });
  }
  const placeholders = commonActions.filter((a) => !f.actions.has(a));
  for (const a of placeholders) f.actions.set(a, [{ ...idle, ticks: 2, hit: [] }]);
  return { fighter: f, placeholders };
}
