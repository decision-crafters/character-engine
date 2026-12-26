import type { Fighter } from './types.ts';
export function manifest({ id, display, author, sounds }: Fighter) {
  return `[Info]
name = "${id}"
displayname = "${display}"
author = "${author}"
mugenversion = 1.1
localcoord = 320,240
pal.defaults = 1

[Files]
cmd = ${id}.cmd
cns = ${id}.cns
st = ${id}.cns
stcommon = common1.cns
sprite = ${id}.sff
anim = ${id}.air
${sounds ? 'sound = ' + id + '.snd\n' : ''}`;
}
