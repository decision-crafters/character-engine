export type Form = { healthPercent: number; speedPercent: number; damageTakenPercent: number };
export type Rules = { form?: Form; airCombo: boolean };

function spliceOnce(source: string, marker: string, replacement: string) {
  if (source.split(marker).length !== 2)
    throw new Error('Incompatible kit. Expected a single ' + marker);
  return source.replace(marker, () => replacement);
}

function transformation(form: Form) {
  const speed = (form.speedPercent - 100) / 100;
  return `
[State -3, Restore sprites between rounds]
type = RemapSprite
trigger1 = RoundState < 2 && Time = 0
reset = 1

[State -3, Light frame]
type = PosAdd
trigger1 = var(51) && StateNo = 20 && StateType = S && Vel X != 0
x = Vel X * ${speed.toFixed(3)}

[State -3, Exposed core]
type = DefenceMulSet
trigger1 = RoundState = 2
value = IfElse(var(51), ${(100 / form.damageTakenPercent).toFixed(6)}, 1)
multype = 1
onhit = 0
`;
}

const change = `
[State 3000, Second form]
type = RemapSprite
trigger1 = Time = 14 && var(51)
preset = "patina"

[State 3000, Break]
type = EnvShake
trigger1 = Time = 14 && var(51)
time = 10
ampl = -3

[State 3000, Flash]
type = PalFX
trigger1 = Time = 14 && var(51)
time = 6
add = 110,220,255
`;

// Use the kit's existing lifted palm animation and matching hit geometry.
// Action 3100 contains one element per tick. Start at element 51 (tick 50).
function pursuit(cns: string, needsMeter: boolean) {
  const first = cns.indexOf('[State 3100, Rising palm]');
  const end = cns.indexOf('[State 3100, Body blow]', first);
  if (first < 0 || end < first) throw new Error('Missing the powered palm sequence');
  const hits = cns.slice(first, end).split(/(?=\[State 3100, )/);
  if (hits.length !== 4) throw new Error('Expected four palm attacks');
  const attacks = hits.map((hit, i) => {
    const time = [57, 75, 86, 98][i];
    let block = spliceOnce(hit, 'trigger1 = Time = ' + time, 'trigger1 = Time = ' + (time - 50)).replace(
      '[State 3100,',
      '[State 3200,',
    );
    if (i === 3)
      block = spliceOnce(
        spliceOnce(block, 'ground.velocity = 0,0', 'ground.velocity = -5,-3.2'),
        '\nfall = 0',
        '\nfall = 1',
      );
    return block;
  });
  return `
[Statedef 3200]
type = S
movetype = A
physics = N
ctrl = 0
velset = 0,0
sprpriority = 2
poweradd = ${needsMeter ? -1000 : 0}

[State 3200, Pursue]
type = ChangeAnim
trigger1 = Time = 0
value = 3100
elem = 51

[State 3200, Close]
type = VelSet
trigger1 = Time < 7
x = IfElse(P2Dist X > 55, 4, 0)

[State 3200, Plant]
type = VelSet
trigger1 = Time = 7
x = 0

[State 3200, Trail]
type = AfterImage
trigger1 = Time = 2
time = 47
length = 6
timegap = 1
framegap = 2
palcolor = 0
palbright = 0,62,86
trans = add1

[State 3200, Fighter Audio]
type = PlaySnd
trigger1 = Time = 19
value = S10,2
channel = 0

${attacks.join('')}
[State 3200, Carry]
type = TargetBind
trigger1 = NumTarget && MoveHit && Time = [9,47]
time = 1
pos = 55, IfElse(Time < 16,-5*(Time-9),-35)

[State 3200, Recover]
type = ChangeState
trigger1 = Time >= 65
value = 0
ctrl = 1
`;
}

export function compileStates(cns: string, cmd: string, rules: Rules, preset = '') {
  const { form, airCombo } = rules;
  if (/var\(51\)|\[statedef 3200\]|remappreset/i.test(cns + cmd))
    throw new Error('Mechanics slots already in use');
  if (form) {
    if (!preset.startsWith('[RemapPreset patina]')) throw new Error('Missing alternate form');
    const ready = `Life * 100 <= LifeMax * ${form.healthPercent}`;
    cmd = spliceOnce(
      cmd,
      'triggerall = Power >= 3000 && !var(1)',
      `triggerall = Alive && !var(1) && !var(51) && (Power >= 3000 || ${ready})`,
    );
    cns = spliceOnce(cns, '[Statedef -3]', preset + '\n\n[Statedef -3]\n' + transformation(form));
    cns = spliceOnce(
      cns,
      '[State -3, Aura]\ntype = PalFX\ntrigger1 = var(1)>0',
      '[State -3, Aura]\ntype = PalFX\ntrigger1 = var(1)>0 && !var(51)',
    );
    cns = spliceOnce(
      cns,
      '[State 3000, Activate]',
      `[State 3000, Patina Break]
type = VarSet
trigger1 = Time = 14 && ${ready}
v = 51
value = 1
${change}
[State 3000, Activate]`,
    );
  }
  if (airCombo) {
    cmd = spliceOnce(
      cmd,
      '[State -1, 3000]',
      `[State -1, Lift on contact]
type = ChangeState
value = 3200
triggerall = RoundState = 2 && StateNo = 220 && MoveHit && P2Life > 0
triggerall = ${form ? 'var(51)' : 'Power >= 1000'}
trigger1 = !AILevel && command = "x"
trigger2 = AILevel > 0

[State -1, 3000]`,
    );
    cns += pursuit(cns, !form);
  }
  if (form) cns = cns.replace(/^(value = S10,\d+)$/gm, '$1\nfreqmul = IfElse(var(51),0.87,1)');
  return { cns, cmd };
}
