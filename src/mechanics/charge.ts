import { spliceOnce } from './template.ts';

export type Charge = { powerPerTick: number; durationTicks: number; normalDamagePercent: number };

// Arin's 3000 animation contains hurt boxes throughout. Keep them active while
// charging. Enter the original powered state to spend meter and play the voice.
export function compileCharge(cns: string, cmd: string, charge: Charge) {
  if (/\[statedef\s+3300\]|"charge-hold"/i.test(cns + cmd))
    throw new Error('Charge slots already in use');
  cmd = spliceOnce(
    cmd,
    '[Statedef -1]',
    `[Command]
name = "charge-hold"
command = /c
time = 1

[Statedef -1]

[State -1, Gather energy]
type = ChangeState
value = 3300
triggerall = Alive && RoundState = 2 && StateType = S && ctrl
triggerall = Power < 3000 && !var(1)
trigger1 = !AILevel && command = "c"
trigger2 = AILevel && P2Dist X > 105 && P2MoveType != A && Random < 6 * AILevel`,
  );
  cns = spliceOnce(
    cns,
    '[State 3000, Activate]\ntype = VarSet\ntrigger1 = Time = 14\nv = 1\nvalue = 360',
    `[State 3000, Activate]
type = VarSet
trigger1 = Time = 14
v = 1
value = ${charge.durationTicks}`,
  );
  cns = spliceOnce(
    cns,
    'add = 40,24,0',
    `add = 68,34,0
mul = 310,277,180
sinadd = 25,16,0,28`,
  );
  // The existing powered Rush consumes var(1) on entry. Boost only normals.
  const normals = [200, 210, 220, 230];
  for (const state of normals) {
    const start = cns.indexOf('[Statedef ' + state + ']');
    const end = cns.indexOf('[Statedef ', start + 1);
    if (start < 0 || end < 0) throw new Error('Missing Arin normal ' + state);
    const block = cns.slice(start, end);
    const match = block.match(/^damage = (\d+),0$/m);
    if (!match) throw new Error('Expected a single normal hit');
    const base = Number(match[1]);
    const powered = Math.round((base * charge.normalDamagePercent) / 100);
    cns =
      cns.slice(0, start) +
      spliceOnce(block, match[0], `damage = IfElse(var(1)>0,${powered},${base}),0`) +
      cns.slice(end);
  }
  cns += `
[Statedef 3300]
type = S
movetype = I
physics = S
ctrl = 0
velset = 0,0
anim = 3000
sprpriority = 2

[State 3300, Enter powered form]
type = ChangeState
trigger1 = Alive && RoundState = 2 && Power >= 3000
value = 3000

[State 3300, Release]
type = ChangeState
trigger1 = RoundState != 2
trigger2 = !AILevel && command != "charge-hold"
trigger3 = AILevel && P2Dist X < 80
value = 0
ctrl = 1

[State 3300, Gather]
type = PowerAdd
trigger1 = 1
value = ${charge.powerPerTick}

[State 3300, Charge loop]
type = ChangeAnim
trigger1 = AnimTime = 0
value = 3000

[State 3300, Signal]
type = PalFX
trigger1 = Time % 24 = 0
time = 24
add = 30,16,0
sinadd = 30,20,0,24

[State 3300, Pulse]
type = Explod
trigger1 = Time % 32 = 0
anim = 3010
postype = p1
pos = 4,-54
scale = .15,.15
sprpriority = 4
removetime = -2
ownpal = 1
`;
  return { cns, cmd };
}
