import type { Fighter } from './types.ts';

export function commands({ moves }: Fighter) {
  const buttons = ['x', 'y', 'z', 'a', 'b', 'c', 's'];
  const bindings = Object.fromEntries(buttons.map((b) => [b, b]));
  const directions = {
    holdfwd: '/$F',
    holdback: '/$B',
    holdup: '/$U',
    holddown: '/$D',
    recovery: 'x+y',
  };
  return (
    '[Remap]\n' +
    buttons.map((b) => b + ' = ' + b).join('\n') +
    '\n\n[Defaults]\ncommand.time = 15\ncommand.buffer.time = 1\n' +
    Object.entries({ ...bindings, ...directions })
      .map(
        ([name, key]) => `
[Command]
name = "${name}"
command = ${key}
time = 1
`,
      )
      .join('') +
    '\n[Statedef -1]\n' +
    moves
      .map(
        (m) => `
[State -1, ${m.name}]
type = ChangeState
value = ${m.id}
triggerall = !AILevel && RoundState = 2 && StateType = S
triggerall = command = "${m.button}"${m.shot ? ` && !NumProjID(${m.shot.action})` : ''}
trigger1 = ctrl
${(m.cancelFrom ?? []).map((id, i) => 'trigger' + (i + 2) + ' = StateNo = ' + id + ' && MoveContact').join('\n')}
`,
      )
      .join('') +
    moves
      .map(
        (m) => `
[State -1, CPU ${m.id}]
type = ChangeState
value = ${m.id}
triggerall = AILevel && RoundState = 2 && StateType = S && ctrl
triggerall = ${m.shot ? `P2Dist X > 112 && !NumProjID(${m.shot.action})` : m.dash ? 'P2Dist X >= 80 && P2Dist X <= 155' : 'P2Dist X < ' + (m.launch ? 65 : 85)}
trigger1 = Random < ${m.shot ? 8 : 6} * AILevel
`,
      )
      .join('')
  );
}
