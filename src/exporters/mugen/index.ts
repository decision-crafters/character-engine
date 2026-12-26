import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { air } from './air.ts';
import { commands } from './cmd.ts';
import { states } from './cns.ts';
import { manifest } from './def.ts';
import { readSff, writeSff } from './sff.ts';
import { writeSnd } from './snd.ts';
import { validate } from './validate.ts';
import type { Fighter } from './types.ts';
export type * from './types.ts';

export function compile(f: Fighter) {
  validate(f);
  const sff = writeSff(f.sprites, [{ group: 1, item: 1, colors: f.palette }]);
  const check = readSff(sff);
  if (
    check.sprites.length !== f.sprites.length ||
    check.sprites.some((s, i) => !s.data.equals(f.sprites[i].png))
  )
    throw Error('SFF round trip failed');
  return {
    def: manifest(f),
    sff,
    air: air(f.actions),
    cmd: commands(f),
    cns: states(f),
    ...(f.sounds ? { snd: writeSnd(f.sounds.hit, f.sounds.guard) } : {}),
  };
}
export async function exportFighter(f: Fighter, root: string) {
  const files = compile(f);
  const dir = join(root, f.id);
  await mkdir(dir, { recursive: true });
  for (const [ext, data] of Object.entries(files)) await writeFile(join(dir, f.id + '.' + ext), data);
  return {
    dir,
    sprites: f.sprites.length,
    actions: f.actions.size,
    moves: f.moves.length,
    files: Object.keys(files),
  };
}
