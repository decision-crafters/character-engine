import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readSff, writeSff } from '../src/exporters/mugen/sff.ts';
import { readRules, pack, packRoster } from '../src/mechanics/pack.ts';
import { compileStates } from '../src/mechanics/states.ts';

const support = 'ikemen-kit';
const profile = { healthPercent: 30, speedPercent: 125, damageTakenPercent: 120 };
const plan = {
  format: 'combat-mechanics/1',
  mode: 'custom',
  fighters: { vesper: { rules: { transformation: { support, ...profile }, 'air-combo': { support } } } },
  team: { 'team-assist': { support: 'design-only' } },
};
const cmd = '[State -1, 3000]\ntriggerall = Power >= 3000 && !var(1)\n';
const cns =
  '[Statedef -3]\n[State -3, Aura]\ntype = PalFX\ntrigger1 = var(1)>0\n[State 3000, Activate]\nvalue = S10,3\n' +
  [57, 75, 86, 98]
    .map(
      (t, i) =>
        `[State 3100, ${i ? 'Palm' : 'Rising palm'}]\ntype = HitDef\ntrigger1 = Time = ${t}\nground.velocity = 0,0\nfall = 0\n`,
    )
    .join('') +
  '[State 3100, Body blow]\n';
test('portable plan and draft select the same reviewed rules', () => {
  assert.deepEqual(readRules({ mechanics: plan }, 'vesper'), { airCombo: true, form: profile });
  assert.deepEqual(readRules({ ...plan, mode: 'off' }, 'vesper'), { airCombo: false });
  assert.throws(() => readRules(plan, 'other'), /No mechanics/);
  const invalid = structuredClone(plan);
  invalid.fighters.vesper.rules.transformation.healthPercent = '30\nv = 5';
  assert.throws(() => readRules(invalid, 'vesper'), /percentage/);
  invalid.fighters.vesper.rules.flight = { support: 'design-only' };
  assert.throws(() => readRules(invalid, 'vesper'), /Unsupported/);
});
test('solo aerial route requires meter and a confirmed heavy hit', () => {
  const kit = compileStates(cns, cmd, { airCombo: true });
  assert.match(kit.cmd, /StateNo = 220 && MoveHit/);
  assert.match(kit.cmd, /Power >= 1000/);
  assert.match(kit.cns, /poweradd = -1000/);
  assert.doesNotMatch(kit.cns, /RemapSprite/);
  assert.throws(() => compileStates(kit.cns, kit.cmd, { airCombo: true }), /already/);
  assert.throws(() => compileStates('', cmd, { airCombo: true }), /Missing/);
});
test('transformation can be selected without a combo', () => {
  const kit = compileStates(cns, cmd, { form: profile, airCombo: false }, '[RemapPreset patina]');
  assert.match(kit.cmd, /LifeMax \* 30/);
  assert.match(kit.cns, /0.833333/);
  assert.match(kit.cns, /Vel X \* 0.250/);
  assert.doesNotMatch(kit.cns, /3200/);
});
test('pack adds an anchored alternate sprite, retains originals and refuses to overwrite', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ofl-mechanics-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const input = join(root, 'od_vesper'),
    out = join(root, 'out'),
    file = join(root, 'plan.json');
  await mkdir(input);
  const canvas = createCanvas(2, 2),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffbd22';
  ctx.fillRect(0, 0, 1, 1);
  const frame = {
    group: 10,
    image: 3,
    axisX: 1,
    axisY: 2,
    w: 2,
    h: 2,
    format: 12,
    pal: 0,
    png: await canvas.encode('png'),
  };
  const sff = writeSff(
    [frame, { ...frame, group: 9000 }],
    [{ group: 1, item: 1, colors: Array(256).fill([0, 0, 0]) }],
  );
  const air = '[Begin Action 3100]\n' + '10, 3, 0, 0, 1\n'.repeat(230);
  for (const [ext, data] of Object.entries({ cns, cmd, air, sff, def: 'test', snd: 'test' }))
    await writeFile(join(input, 'od_vesper.' + ext), data);
  await writeFile(file, JSON.stringify(plan));
  const result = await pack(file, input, 'vesper', out);
  assert.deepEqual(result.teamDesignOnly, ['team-assist']);
  const get = (ext) => readFile(join(result.dst, 'od_vesper.' + ext));
  const sprites = readSff(await get('sff')).sprites;
  assert.deepEqual(
    sprites.map((s) => s.group),
    [10, 9000, 20010],
  );
  assert.deepEqual(sprites[0].data, frame.png);
  assert.equal(sprites[2].axisY, 2);
  ctx.clearRect(0, 0, 2, 2);
  ctx.drawImage(await loadImage(sprites[2].data), 0, 0);
  const px = ctx.getImageData(0, 0, 2, 2).data;
  assert.ok(px[2] > px[0]);
  assert.equal(px[7], 0);
  assert.match(String(await get('cmd')), /triggerall = var\(51\)/);
  assert.match(String(await get('cns')), /10,3 = 20010,3/);
  assert.equal(String(await get('air')), air);
  assert.equal(String(await readFile(join(input, 'od_vesper.cns'))), cns);
  await assert.rejects(pack(file, input, 'vesper', out), /exists/);
  await assert.rejects(pack(file, input, 'vesper', root), /exists/);
});

const charge = { support, powerPerTick: 32, durationTicks: 360, normalDamagePercent: 120 };
const mixed = {
  format: 'combat-mechanics/1',
  mode: 'mixed',
  fighters: {
    arin: { style: 'powerhouse', rules: { 'energy-charge': charge } },
    vesper: { style: 'crossover', rules: { 'air-combo': { support } } },
  },
  team: {},
};
test('mixed plans reject mismatched styles, design-only proposals and invalid charge settings', () => {
  assert.equal(readRules(mixed, 'arin').charge.powerPerTick, 32);
  assert.equal(readRules(mixed, 'vesper').charge, undefined);
  const invalid = structuredClone(mixed);
  invalid.fighters.arin.style = 'crossover';
  assert.throws(() => readRules(invalid, 'arin'), /Style/);
  invalid.fighters.arin.style = 'powerhouse';
  invalid.fighters.arin.rules['energy-charge'].durationTicks = '300\nv = 1';
  assert.throws(() => readRules(invalid, 'arin'), /integer/);
  invalid.fighters.arin.rules['energy-charge'].support = 'design-only';
  assert.throws(() => readRules(invalid, 'arin'), /Unsupported/);
  invalid.fighters.vesper.rules = structuredClone(mixed.fighters.arin.rules);
  assert.throws(() => readRules(invalid, 'vesper'), /Unsupported/);
});

test('one mixed export builds two isolated kits and rolls back an incomplete roster', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ofl-mixed-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'story.json'),
    out = join(root, 'match');
  await writeFile(file, JSON.stringify({ mechanics: mixed }));
  async function kit(id, src, commands, air) {
    const name = 'od_' + id;
    const dir = join(root, name);
    await mkdir(dir);
    for (const [ext, data] of Object.entries({
      cns: src,
      cmd: commands,
      air,
      def: id,
      snd: id,
      sff: id,
    }))
      await writeFile(join(dir, name + '.' + ext), data);
  }
  const arin =
    '[Statedef -3]\nadd = 40,24,0\n[State 3000, Activate]\ntype = VarSet\ntrigger1 = Time = 14\nv = 1\nvalue = 360\n' +
    [200, 210, 220, 230].map((id) => '[Statedef ' + id + ']\ndamage = 44,0\n').join('') +
    '[Statedef 3100]\n[State 3100, Exit Rush IV]\n';
  await kit('arin', arin, '[Statedef -1]\n', '[Begin Action 3000]\n[Begin Action 3010]');
  await assert.rejects(packRoster(file, root, out), /ENOENT/);
  await kit('vesper', cns, cmd, '[Begin Action 3100]\n' + '10, 3, 0, 0, 1\n'.repeat(230));
  const results = await packRoster(file, root, out);
  assert.equal(results.length, 2);
  const output = (id, ext) => readFile(join(out, 'od_' + id, 'od_' + id + '.' + ext), 'utf8');
  const a = await output('arin', 'cns'),
    v = await output('vesper', 'cns');
  assert.match(a, /\[Statedef 3300\]/);
  assert.match(a, /type = PowerAdd\ntrigger1 = 1\nvalue = 32/);
  assert.match(a, /damage = IfElse\(var\(1\)>0,53,44\),0/);
  assert.match(await output('arin', 'cmd'), /command = \/c/);
  assert.doesNotMatch(a, /\[Statedef 3200\]/);
  assert.doesNotMatch(v, /\[Statedef 3300\]/);
  assert.match(v, /poweradd = -1000/);
  assert.match(await output('vesper', 'cmd'), /MoveHit/);
  assert.equal(await output('vesper', 'snd'), 'vesper');
  assert.equal(await output('arin', 'snd'), 'arin');
  await assert.rejects(packRoster(file, root, out), /EEXIST/);
  assert.equal(await output('arin', 'cns'), a);
});
