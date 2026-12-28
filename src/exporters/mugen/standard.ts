// Elecbyte spr.html, "Required Sprites". AIR action IDs and SFF keys are separate namespaces.
import type { SffSprite } from './sff.ts';
import type { Fighter } from './types.ts';
import { decodeIndexedPng } from './png.ts';

export type Anchors = { mid: [number, number]; head: [number, number] };
export const poses = [5000, 5010, 5020, 5030, 5040, 5060, 5070].flatMap((group) =>
  Array.from({ length: group === 5030 ? 6 : group === 5060 ? 2 : 3 }, (_, i) => ({
    group,
    image: i * 10,
    variants: group === 5020 ? 1 : 3,
  })),
);
export const requiredIds = poses.flatMap(({ group, image, variants }) =>
  Array.from({ length: variants }, (_, i) => [group + i, image].join()),
);
export const throwIds = [
  '5000,0',
  '5010,0',
  '5010,10',
  '5061,0',
  '5071,0',
  '5071,10',
  '5071,20',
  '5031,0',
  '5011,0',
  '5030,40',
  '5030,30',
];

type Key = { group: number; image: number };
const key = (s: Key) => [s.group, s.image].join();
export function checkRequired(sprites: Key[]) {
  const ids = new Set(sprites.map(key));
  return requiredIds.filter((k) => !ids.has(k));
}

// The same artwork can be bound at three points in another author's animation.
// Anchor coordinates are absolute pixels in the cropped PNG, never CNS units.
export function completeSprites(
  sprites: SffSprite[],
  anchors: Record<string, Anchors>,
  fallback?: (group: number, image: number) => SffSprite,
  estimate?: (sprite: SffSprite) => Anchors,
) {
  const byId = new Map(sprites.map((s) => [key(s), s]));
  if (byId.size !== sprites.length) throw Error('Duplicate SFF key');
  const added: SffSprite[] = [];
  for (const { group, image, variants } of poses) {
    const id = [group, image].join();
    let base = byId.get(id);
    if (!base) {
      if (!fallback) throw Error('Missing reaction pose ' + id);
      base = { ...fallback(group, image), group, image };
      added.push(base);
    }
    let points = anchors[id];
    for (let i = 1; i < variants; i++) {
      if (byId.has([group + i, image].join())) continue;
      if (!points && estimate) points = estimate(base);
      if (!points) throw Error('Missing anchors for ' + id);
      const point = i === 1 ? points.mid : points.head;
      if (!Array.isArray(point) || point.length !== 2) throw Error('Invalid anchors for ' + id);
      const [axisX, axisY] = point;
      if (![axisX, axisY].every((n) => Number.isInteger(n) && n >= -32768 && n <= 32767))
        throw Error('Invalid anchors for ' + id);
      added.push({ ...base, group: group + i, axisX, axisY });
    }
  }
  return added;
}

// Legacy clips lack joint metadata. Estimate from the visible silhouette only
// for previews and report every estimate to the caller.
function silhouette(s: SffSprite): Anchors {
  if (s.format === 12) throw Error('Supply explicit throwAnchors for RGBA pose ' + key(s));
  const { w, h, idx } = decodeIndexedPng(s.png);
  let l = w,
    t = h,
    r = -1,
    b = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (idx[y * w + x]) {
        l = Math.min(x, l);
        r = Math.max(x, r);
        t = Math.min(t, y);
        b = Math.max(y, b);
      }
  if (r < 0) throw Error('Empty reaction pose ' + key(s));
  const cx = Math.round((l + r) / 2),
    cy = Math.round((t + b) / 2);
  const horizontal = r - l > 1.2 * (b - t);
  const reverse = s.group === 5070 || (s.group === 5060 && s.image === 10);
  const fraction = reverse ? 0.9 : 0.1;
  return {
    mid: [cx, cy],
    head: horizontal
      ? [Math.round(l + (r - l) * fraction), cy]
      : [cx, Math.round(t + (b - t) * fraction)],
  };
}

export function prepareFighter(f: Fighter, strict = false) {
  const byId = new Map(f.sprites.map((s) => [key(s), s]));
  const approximations: string[] = [];
  const estimatedAnchors: string[] = [];
  const added = completeSprites(
    f.sprites,
    f.throwAnchors ?? {},
    strict
      ? undefined
      : (group, image) => {
          const i = image / 10;
          // Prefer the native reaction clip. A downed pose uses the landing / lie-down actions.
          const action =
            group === 5040
              ? [5100, 5110, 5080][i]
              : group === 5030 && i >= 2
                ? 5050
                : group === 5070 && i === 2
                  ? 5050
                  : group;
          const seq = f.actions.get(action)!;
          const fraction = group === 5030 ? i / 5 : group === 5060 ? i : i / 2;
          const source = seq[Math.round((seq.length - 1) * fraction)];
          const sprite = byId.get(key(source));
          if (!sprite) throw Error('Missing reaction source ' + key(source));
          approximations.push([group, image].join() + ' <- ' + key(sprite));
          return sprite;
        },
    strict
      ? undefined
      : (s) => {
          estimatedAnchors.push(key(s));
          return silhouette(s);
        },
  );
  return {
    fighter: { ...f, sprites: [...f.sprites, ...added] },
    report: { added: added.length, approximations, estimatedAnchors },
  };
}
