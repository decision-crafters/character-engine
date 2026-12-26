import { moves } from './moves.mjs';

export function commands(tide) {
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
[State -1, ${(tide && m.tide) || m.name}]
type = ChangeState
value = ${m.id}
triggerall = !AILevel && RoundState = 2 && StateType = S
triggerall = command = "${m.button}"${m.cast ? ' && !NumProjID(1001)' : ''}
trigger1 = ctrl
${m.id === 210 ? 'trigger2 = StateNo = 200 && MoveContact' : m.id >= 1000 ? 'trigger2 = StateNo = [200,220]\ntrigger2 = MoveContact' : ''}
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
triggerall = ${m.cast ? 'P2Dist X > 112 && !NumProjID(1001)' : m.id === 1100 ? 'P2Dist X = [80,155]' : 'P2Dist X < ' + (m.id === 1200 ? 65 : 85)}
trigger1 = Random < ${m.cast ? 8 : 6} * AILevel
`,
      )
      .join('')
  );
}

function attack(m, tide) {
  const id = m.id,
    launcher = id === 1200,
    dash = id === 1100;
  const shot = m.cast !== undefined;
  return `
[Statedef ${id}]
type = S
movetype = A
physics = N
juggle = 4
ctrl = 0
velset = 0,0
anim = ${id}
sprpriority = 2
poweradd = 30

${
  dash || launcher
    ? `[State ${id}, Trail]
type = AfterImage
trigger1 = Time = 3
time = 15
length = 6
timegap = 1
framegap = 2
palcolor = 0
palbright = ${tide ? '0,45,75' : '85,30,0'}
trans = add1
`
    : ''
}
${
  dash
    ? `[State 1100, Advance]
type = VelSet
trigger1 = Time = [2,10]
x = IfElse(P2Dist X > 70, ${tide ? 10 : 8}, 0)

[State 1100, Brake]
type = VelSet
trigger1 = Time = 11
x = 0
`
    : ''
}
${
  launcher
    ? `[State 1200, Takeoff]
type = StateTypeSet
trigger1 = Time = 11
statetype = A
physics = N

[State 1200, Lift]
type = VelSet
trigger1 = Time = 11
x = 1.6
y = ${tide ? -5.8 : -6.5}

[State 1200, Gravity]
type = VelAdd
trigger1 = Time > 11
y = 0.58
`
    : ''
}
[State ${id}, Connect]
type = ${shot ? 'Projectile' : 'HitDef'}
trigger1 = Time = ${shot ? m.cast : m.active[0]}
${
  shot
    ? `projid = 1001
projanim = 1001
projhitanim = -1
projremanim = -1
projcancelanim = -1
projremovetime = 85
projhits = 1
projpriority = 1
projscale = 0.28,0.28
velocity = ${tide ? 6.0 : 4.7},0
offset = 69,${tide ? -55 : -72}
`
    : ''
}attr = S, ${shot ? 'SP' : id >= 1000 ? 'SA' : 'NA'}
animtype = ${launcher ? 'Up' : 'Medium'}
damage = ${m.damage},${id >= 1000 ? 6 : 0}
guardflag = MA
hitflag = MAF
pausetime = 7,9
sparkno = 2
guard.sparkno = 40
sparkxy = ${shot ? '0,0' : '-8,' + (id === 220 ? -56 : -72)}
hitsound = F5,0
guardsound = F6,0
ground.type = ${id === 220 ? 'Low' : 'High'}
ground.slidetime = 12
ground.hittime = 16
ground.velocity = ${launcher ? '-3.5,-8.2' : id === 200 ? '-2.4' : dash ? '-7' : '-4.5'}
air.velocity = -3,-5
${launcher ? 'fall = 1\nfall.recover = 0' : ''}

${
  launcher
    ? `[State 1200, Ground]
type = PosSet
trigger1 = Time > 16 && Pos Y >= 0 && Vel Y > 0
y = 0

[State 1200, Stop]
type = VelSet
trigger1 = Time > 16 && Pos Y >= 0 && Vel Y > 0
x = 0
y = 0
`
    : ''
}
[State ${id}, Recover]
type = ChangeState
trigger1 = ${launcher ? 'Time > 16 && Pos Y >= 0 && Vel Y >= 0' : 'Time >= ' + m.frames.length}
value = ${launcher ? 52 : 0}
ctrl = ${launcher ? 0 : 1}
`;
}
export function states(tide) {
  return (
    `[Data]
life = 1000
attack = 100
defence = 100
airjuggle = 15
liedown.time = 44
sparkno = 2
guard.sparkno = 40
fall.defence_up = 50

[Size]
xscale = 0.28
yscale = 0.28
ground.back = 21
ground.front = 23
air.back = 16
air.front = 16
height = 94
attack.dist = 104
proj.attack.dist = 95
proj.doscale = 0
head.pos = 12,-81
mid.pos = 2,-55

[Velocity]
walk.fwd = 2.4
walk.back = -2.1
run.fwd = 4.6,0
run.back = -4.5,-3.8
jump.neu = 0,-8.4
jump.back = -2.6
jump.fwd = 2.6
runjump.fwd = 4,-8.1

[Movement]
yaccel = .44
stand.friction = .85
crouch.friction = .82
airjump.num = 0
air.gethit.groundlevel = 25
air.gethit.groundrecover.ground.threshold = -20
air.gethit.groundrecover.groundlevel = 10
air.gethit.airrecover.threshold = -1
air.gethit.airrecover.yaccel = .35
air.gethit.trip.groundlevel = 15
down.bounce.offset = 0,20
down.bounce.yaccel = .4
down.bounce.groundlevel = 12
down.friction.threshold = .05

[Statedef -3]
[State -3, Keep the wide stance in view without changing player push distance]
type = Width
trigger1 = 1
edge = 40,45
ignorehitpause = 1

[Statedef 180]
type = S
movetype = I
physics = S
ctrl = 0
anim = 180
velset = 0,0
` + moves.map((m) => attack(m, tide)).join('')
  );
}
