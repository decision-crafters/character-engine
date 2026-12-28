import assert from 'node:assert/strict';
import type { Fighter } from './types.ts';

// Quick VS profile. The importer reports any actions it had to approximate.
export const commonActions = [
  0, 5, 6, 10, 11, 12, 20, 21, 40, 41, 42, 43, 44, 45, 46, 47, 100, 105, 110, 111, 115, 120, 121, 122,
  130, 131, 132, 140, 141, 142, 150, 151, 152, 170, 175, 180, 181, 182, 183, 190, 191, 192, 195, 5000,
  5001, 5002, 5005, 5006, 5007, 5010, 5011, 5012, 5015, 5016, 5017, 5020, 5021, 5022, 5025, 5026, 5027,
  5030, 5035, 5040, 5050, 5051, 5052, 5060, 5061, 5062, 5070, 5071, 5080, 5090, 5100, 5101, 5110, 5120,
  5150, 5160, 5170, 5200, 5210, 5300, 5500,
];
const integer = (v: number, lo = 0, hi = 65535) => Number.isInteger(v) && v >= lo && v <= hi;
const label = (s: string) => typeof s === 'string' && s.trim() && !/[\x00-\x1f";\[\]]/.test(s);
export function validate(f: Fighter) {
  assert(
    /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(f.id) && label(f.display) && label(f.author),
    'Invalid fighter identity',
  );
  assert(Number.isFinite(f.scale) && f.scale > 0, 'Invalid scale');
  assert(
    f.palette.length >= 2 &&
      f.palette.length <= 256 &&
      f.palette.every((c) => c.length === 3 && c.every((v) => integer(v, 0, 255))),
    'Invalid palette',
  );
  const sprites = new Set<string>();
  for (const s of f.sprites) {
    const key = [s.group, s.image].join();
    assert(!sprites.has(key), 'Duplicate sprite ' + key);
    assert(
      integer(s.group) &&
        integer(s.image) &&
        integer(s.axisX, -32768, 32767) &&
        integer(s.axisY, -32768, 32767) &&
        s.pal === 0,
      'Invalid sprite ' + key,
    );
    const b = s.png;
    assert(
      integer(s.w, 1) &&
        integer(s.h, 1) &&
        b.toString('hex', 0, 8) === '89504e470d0a1a0a' &&
        b[24] === 8 &&
        ((s.format === 12 && b[25] === 6) ||
          ((s.format === undefined || s.format === 10) && b[25] === 3)) &&
        b.readUInt32BE(16) === s.w &&
        b.readUInt32BE(20) === s.h,
      'Expected matching indexed or RGBA PNG ' + key,
    );
    sprites.add(key);
  }
  for (const k of ['9000,0', '9000,1']) assert(sprites.has(k), 'Missing portrait ' + k);
  for (const id of commonActions) assert(f.actions.has(id), 'Missing common action ' + id);
  for (const [id, cels] of f.actions) {
    assert(integer(id) && cels.length, 'Invalid action ' + id);
    for (const [i, c] of cels.entries()) {
      assert(sprites.has([c.group, c.image].join()), 'Dangling sprite in action ' + id);
      assert(
        integer(c.ticks, 1) || (c.ticks === -1 && i === cels.length - 1 && ![5160, 5170].includes(id)),
        'Invalid duration in ' + id,
      );
      for (const box of [...c.hurt, ...c.hit]) {
        assert(
          box.length === 4 &&
            box.every((v) => integer(v, -32768, 32767)) &&
            box[0] <= box[2] &&
            box[1] <= box[3],
          'Invalid collision box in ' + id,
        );
      }
    }
  }
  const ids = new Set(f.moves.map((m) => m.id));
  assert(
    ids.size === f.moves.length &&
      ids.size > 0 &&
      new Set(f.moves.map((m) => m.button)).size === ids.size,
    'Expected unique moves and buttons',
  );
  if (f.trail)
    assert(f.trail.length === 3 && f.trail.every((v) => integer(v, 0, 255)), 'Invalid trail color');
  for (const m of f.moves) {
    const seq = f.actions.get(m.id);
    assert(
      seq &&
        integer(m.id, 200, 4999) &&
        label(m.name) &&
        /^[xyzabc]$/.test(m.button) &&
        integer(m.damage, 1),
      'Invalid move ' + m.id,
    );
    assert(
      (m.cancelFrom ?? []).every((v) => ids.has(v)),
      'Unknown cancel source',
    );
    const length = seq.reduce((n, c) => n + Math.max(1, c.ticks), 0);
    if (m.shot) {
      const s = m.shot;
      assert(
        integer(s.tick, 0, length - 1) &&
          Number.isFinite(s.speed) &&
          s.speed > 0 &&
          Number.isFinite(s.x ?? 0) &&
          Number.isFinite(s.y) &&
          f.actions.get(s.action)?.some((c) => c.hit.length),
        'Invalid projectile',
      );
    } else
      assert(
        seq.some((c) => c.hit.length),
        'Missing attack box ' + m.id,
      );
    if (m.launch) {
      const l = m.launch;
      assert(
        integer(l.tick, 0, length - 1) &&
          [l.x, l.y, l.gravity].every(Number.isFinite) &&
          l.y < 0 &&
          l.gravity > 0,
        'Invalid launch',
      );
    }
    assert([m.dash ?? 0, m.knockback ?? 0].every(Number.isFinite), 'Invalid move velocity');
  }
}
