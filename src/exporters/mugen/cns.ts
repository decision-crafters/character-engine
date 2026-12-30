import type { Fighter, Move } from './types.ts';
function attack(m: Move, f: Fighter) {
  const cels = f.actions.get(m.id)!;
  const start = cels.findIndex((c) => c.hit.length);
  const active = cels.slice(0, start).reduce((n, c) => n + c.ticks, 0);
  const duration = cels.reduce((n, c) => n + (c.ticks === -1 ? 1 : c.ticks), 0);
  const id = m.id,
    launcher = m.launch,
    dash = m.dash;
  const shot = m.shot;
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
palbright = ${(f.trail ?? [85, 30, 0]).join(',')}
trans = add1
`
    : ''
}
${
  dash
    ? `[State ${id}, Advance]
type = VelSet
trigger1 = Time = [2,10]
x = IfElse(P2Dist X > 70, ${dash}, 0)

[State ${id}, Brake]
type = VelSet
trigger1 = Time = 11
x = 0
`
    : ''
}
${
  launcher
    ? `[State ${id}, Takeoff]
type = StateTypeSet
trigger1 = Time = ${launcher.tick}
statetype = A
physics = N

[State ${id}, Lift]
type = VelSet
trigger1 = Time = ${launcher.tick}
x = ${launcher.x}
y = ${launcher.y}

[State ${id}, Gravity]
type = VelAdd
trigger1 = Time > ${launcher.tick}
y = ${launcher.gravity}
`
    : ''
}
[State ${id}, Connect]
type = ${shot ? 'Projectile' : 'HitDef'}
trigger1 = Time = ${shot ? shot.tick : active}
${
  shot
    ? `projid = ${shot.action}
projanim = ${shot.action}
projhitanim = -1
projremanim = -1
projcancelanim = -1
projremovetime = 85
projhits = 1
projpriority = 1
projscale = ${f.scale},${f.scale}
velocity = ${shot.speed},0
offset = ${shot.x ?? 69},${shot.y}
`
    : ''
}attr = S, ${shot ? 'SP' : m.special ? 'SA' : 'NA'}
animtype = ${launcher ? 'Up' : 'Medium'}
damage = ${m.damage},${m.special ? 6 : 0}
guardflag = MA
hitflag = MAF
pausetime = 7,9
sparkno = 2
guard.sparkno = 40
sparkxy = ${shot ? '0,0' : '-8,' + (m.low ? -56 : -72)}
hitsound = ${f.sounds || f.audio ? 'S' : 'F'}5,0
guardsound = ${f.sounds || f.audio ? 'S' : 'F'}6,0
ground.type = ${m.low ? 'Low' : 'High'}
ground.slidetime = 12
ground.hittime = 16
ground.velocity = ${launcher ? '-3.5,-8.2' : (m.knockback ?? (dash ? -7 : -4.5))}
air.velocity = -3,-5
${launcher ? 'fall = 1\nfall.recover = 0' : ''}

${
  launcher
    ? `[State ${id}, Ground]
type = PosSet
trigger1 = Time > ${launcher.tick} && Pos Y >= 0 && Vel Y > 0
y = 0

[State ${id}, Stop]
type = VelSet
trigger1 = Time > ${launcher.tick} && Pos Y >= 0 && Vel Y > 0
x = 0
y = 0
`
    : ''
}
[State ${id}, Recover]
type = ChangeState
trigger1 = ${launcher ? 'Time > ' + launcher.tick + ' && Pos Y >= 0 && Vel Y >= 0' : 'Time >= ' + duration}
value = ${launcher ? 52 : 0}
ctrl = ${launcher ? 0 : 1}
`;
}
export function states(f: Fighter) {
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
xscale = ${f.scale}
yscale = ${f.scale}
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

[Statedef 191]
type = S
movetype = I
physics = S
ctrl = 0
anim = 191
velset = 0,0

[State 191, Intro]
type = AssertSpecial
trigger1 = AnimTime != 0
flag = intro

[State 191, Ready]
type = ChangeState
trigger1 = AnimTime = 0 || RoundState = 2
value = 0
ctrl = 1

[Statedef 180]
type = S
movetype = I
physics = S
ctrl = 0
anim = 180
velset = 0,0

[State 180, Hold victory pose]
type = Null
trigger1 = 1
` + f.moves.map((m) => attack(m, f)).join('')
  );
}
