import { mkdir, readFile, writeFile, rm, copyFile } from 'node:fs/promises';
import { join, dirname, resolve, basename } from 'node:path';
import { spliceOnce } from './template.ts';
import { moves, buildWardenArt, validateWarden } from './warden-art.ts';

function hit(action: number, wave: boolean) {
  return `
[State ${action}, Contact]
type = HitDef
trigger1 = Time = ${wave ? 16 : 24}
attr = S, SA
animtype = Hard
damage = ${wave ? 86 : 110},0
guardflag = ${wave ? 'L' : 'MA'}
hitflag = MAF
pausetime = 5,7
sparkno = 2
guard.sparkno = 40
sparkxy = -5,${wave ? -27 : -63}
hitsound = S5,2
guardsound = S6,0
ground.type = ${wave ? 'Low' : 'High'}
ground.slidetime = 12
ground.hittime = 15
ground.velocity = ${wave ? '-6' : '-5,-3'}
air.velocity = -4,-3
air.hittime = 18
fall = ${wave ? 0 : 1}
fall.recover = 0
getpower = 60,60
givepower = 220,120
`;
}
export function wardenStates(cns: string, cmd: string) {
  if (/\[Statedef 34\d\d\]|var\(5[456]\)/i.test(cns + cmd))
    throw new Error('Warden slots already in use');
  let controls = '',
    states = '',
    passive = `
[State -3, Bronze shadow]
type = PalFX
trigger1 = !var(1)
time = 2
mul = 216,151,282
add = 18,0,38
`;
  for (const [i, m] of moves.entries()) {
    const n = 3400 + 10 * i,
      v = 54 + i,
      button = m.input.slice(-1);
    const ai = ['P2Dist X > 135', '(P2Dist X >= 78) && (P2Dist X <= 131)', 'P2Dist X < 75'][i];
    controls += `
[State -1, ${m.id}]
type = ChangeState
value = ${n}
triggerall = Alive && RoundState = 2 && StateType != A && ctrl && !var(${v})
trigger1 = !AILevel && command = "holddown" && command = "${button}"
trigger2 = AILevel && ${ai} && Random < 11 * AILevel
`;
    passive += `
[State -3, ${m.id} cooldown]
type = VarAdd
trigger1 = RoundState = 2 && var(${v}) > 0
v = ${v}
value = -1
`;
    states += `
[Statedef ${n}]
type = S
movetype = ${i === 0 ? 'I' : 'A'}
physics = N
ctrl = 0
anim = ${n}
velset = 0,0
sprpriority = 2

[State ${n}, Cooldown]
type = VarSet
trigger1 = Time = 0
v = ${v}
value = ${[180, 210, 300][i]}

[State ${n}, Mark]
type = Explod
trigger1 = Time = 0
anim = ${n + 1}
postype = p1
pos = 0,0
bindtime = -1
scale = .22,.22
sprpriority = 4
removetime = -2
removeongethit = 1
ownpal = 1

[State ${n}, Cue]
type = PlaySnd
trigger1 = Time = 1
value = S7,${[0, 2, 1][i]}
channel = 2
`;
    if (i === 0)
      states += `
[State 3400, Through the threshold]
type = PosAdd
trigger1 = Time = 22
x = IfElse(P2Dist X > 68, P2Dist X - 64, -62)
`;
    if (i === 2)
      states += `
[State 3420, Borrowed time]
type = SuperPause
trigger1 = Time = 16
time = 18
movetime = 18
darken = 1
anim = -1
sound = S7,2
`;
    if (i) states += hit(n, i === 1);
    states += `
[State ${n}, Recover]
type = ChangeState
trigger1 = Time >= 48
value = 0
ctrl = 1
`;
  }
  return {
    cmd: spliceOnce(cmd, '[Statedef -1]', '[Statedef -1]\n' + controls),
    cns: spliceOnce(cns, '[Statedef -3]', '[Statedef -3]\n' + passive) + states,
  };
}

export async function packWarden(plan: unknown, src: string, out: string) {
  validateWarden(plan);
  if (basename(resolve(src)) !== 'od_vesper') throw new Error('Use the original voiced od_vesper kit');
  const base = join(src, 'od_vesper.');
  const text = async (ext: string) => (await readFile(base + ext, 'utf8')).replaceAll('\r\n', '\n');
  const { cmd, cns } = wardenStates(await text('cns'), await text('cmd'));
  const def = spliceOnce(
    (await text('def')).replaceAll('od_vesper', 'od_warden'),
    'displayname = "Vesper"',
    'displayname = "Warden"',
  );
  const dst = resolve(out, 'od_warden');
  await mkdir(dirname(dst), { recursive: true });
  await mkdir(dst);
  try {
    const { air, sff, frames } = await buildWardenArt(await readFile(base + 'sff'), await text('air'));
    for (const [ext, content] of Object.entries({ def, cmd, cns, air, sff }))
      await writeFile(join(dst, 'od_warden.' + ext), content);
    await copyFile(base + 'snd', join(dst, 'od_warden.snd'));
    for (const [path, data] of frames) {
      const target = join(dst, 'frames', path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, data);
    }
    return { status: 'ikemen-go', dst, additionalFrames: frames.size, moves: moves.map((m) => m.id) };
  } catch (error) {
    await rm(dst, { recursive: true, force: true });
    throw error;
  }
}
