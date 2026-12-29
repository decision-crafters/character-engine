import { applyAudio } from '../../audio/index.ts';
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
import { checkRequired, prepareFighter } from './standard.ts';
export type * from './types.ts';

export function compile(input: Fighter, strictReactions = false) {
  return build(input, strictReactions).files;
}
function build(input: Fighter, strictReactions: boolean) {
  validate(input);
  const { fighter: f, report } = prepareFighter(input, strictReactions);
  if (report.added) validate(f);
  const sff = writeSff(f.sprites, [{ group: 1, item: 1, colors: f.palette }]);
  const check = readSff(sff);
  if (
    checkRequired(check.sprites).length ||
    check.sprites.length !== f.sprites.length ||
    check.sprites.some(
      (s, i) =>
        s.axisX !== f.sprites[i].axisX ||
        s.axisY !== f.sprites[i].axisY ||
        !s.data.equals(f.sprites[i].png),
    )
  )
    throw Error('SFF round trip failed');
  if (f.audio && f.sounds) throw Error('Select either audio or sounds');
  const cns = states(f);
  const soundFiles = f.audio
    ? applyAudio(cns, f.audio)
    : f.sounds
      ? { snd: writeSnd(f.sounds.hit, f.sounds.guard) }
      : {};
  const files = {
    def: manifest(f),
    sff,
    air: air(f.actions),
    cmd: commands(f),
    cns,
    ...soundFiles,
  };
  return { files, report };
}
export async function exportFighter(f: Fighter, root: string, strictReactions = false) {
  const { files, report } = build(f, strictReactions);
  const dir = join(root, f.id);
  await mkdir(dir, { recursive: true });
  for (const [ext, data] of Object.entries(files)) await writeFile(join(dir, f.id + '.' + ext), data);
  return {
    dir,
    sprites: f.sprites.length + report.added,
    reactions: report,
    actions: f.actions.size,
    moves: f.moves.length,
    files: Object.keys(files),
  };
}
