import { packWarden } from './warden.ts';
import { compileCharge, type Charge } from './charge.ts';
import { parseArgs } from 'node:util';
import { basename, join, resolve, dirname } from 'node:path';
import { readFile, mkdir, writeFile, copyFile, lstat, rm } from 'node:fs/promises';
import { buildForm } from './form.ts';
import { compileStates, type Rules } from './states.ts';

function inRange(x: unknown, lo: number, hi: number) {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < lo || x > hi)
    throw new Error(`Expected integer or percentage in ${lo}..${hi}`);
  return x;
}
export function readRules(input: unknown, id: string): Rules & { charge?: Charge } {
  const data = input as { mechanics?: unknown };
  const plan = (data?.mechanics ?? data) as {
    format: string;
    mode: string;
    fighters: Record<string, { style?: string; rules: Record<string, Record<string, unknown>> }>;
  };
  if (plan?.format !== 'combat-mechanics/1' || !['custom', 'auto', 'off', 'mixed'].includes(plan.mode))
    throw new Error('Expected combat-mechanics/1');
  if (plan.mode === 'off') return { airCombo: false };
  const rules = plan.fighters?.[id]?.rules;
  if (!rules || !Object.keys(rules).length) throw new Error('No mechanics selected for ' + id);
  const adapters: Record<string, string[]> = {
    arin: ['energy-charge'],
    vesper: ['transformation', 'air-combo'],
  };
  for (const [name, rule] of Object.entries(rules)) {
    if (!adapters[id]?.includes(name) || rule?.support !== 'ikemen-kit')
      throw new Error('Unsupported fighter rule: ' + name);
  }
  if (plan.mode === 'mixed') {
    const styles: Record<string, string[]> = {
      powerhouse: ['energy-charge'],
      crossover: ['air-combo'],
      patina: ['transformation', 'air-combo'],
    };
    const expected = styles[plan.fighters[id].style ?? ''];
    if (
      !Array.isArray(expected) ||
      expected.length !== Object.keys(rules).length ||
      !expected.every((k) => Object.hasOwn(rules, k))
    )
      throw new Error('Style does not match rules for ' + id);
  }
  const charge = rules['energy-charge'];
  if (charge)
    return {
      airCombo: false,
      charge: {
        powerPerTick: inRange(charge.powerPerTick, 10, 60),
        durationTicks: inRange(charge.durationTicks, 60, 600),
        normalDamagePercent: inRange(charge.normalDamagePercent, 101, 150),
      },
    };
  const r = rules.transformation;
  return {
    airCombo: !!rules['air-combo'],
    form: r
      ? {
          healthPercent: inRange(r.healthPercent, 1, 99),
          speedPercent: inRange(r.speedPercent, 101, 150),
          damageTakenPercent: inRange(r.damageTakenPercent, 101, 150),
        }
      : undefined,
  };
}

export async function pack(planFile: string, src: string, id: string, out: string) {
  const data = JSON.parse(await readFile(planFile, 'utf8'));
  if (id === 'warden' && (data.mechanics ?? data).mode !== 'off') return packWarden(data, src, out);
  return buildKit(data, src, id, out);
}
async function buildKit(
  data: { mechanics?: { team?: object }; team?: object },
  src: string,
  id: string,
  out: string,
) {
  const rules = readRules(data, id);
  if (!rules.charge && !rules.form && !rules.airCombo) return { status: 'off', written: false };
  // A kit adapter owns the sprite groups, action timings and controller slots.
  // New archetypes must supply a matching implementation before export.
  const name = basename(resolve(src));
  if (!['arin', 'vesper'].includes(id) || name !== 'od_' + id)
    throw new Error('Expected the od_' + id + ' kit');
  const dst = resolve(out, name);
  const file = (ext: string) => join(src, name + '.' + ext);
  const text = async (ext: string) => (await readFile(file(ext), 'utf8')).replaceAll('\r\n', '\n');
  const air = await text('air');
  const action = air.split('[Begin Action 3100]')[1]?.split('[Begin Action')[0];
  if (rules.airCombo && action?.match(/^\d+, \d+, 0, 0, 1$/gm)?.length !== 230)
    throw new Error('Expected Vesper’s 230-tick palm animation');
  try {
    await lstat(dst);
    throw new Error('Output exists: ' + dst);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  const form = rules.form ? await buildForm(await readFile(file('sff'))) : undefined;
  const source = await text('cns'),
    commands = await text('cmd');
  if (
    rules.charge &&
    (!air.includes('[Begin Action 3000]') ||
      !air.includes('[Begin Action 3010]') ||
      !source.includes('[State 3100, Exit Rush IV]'))
  )
    throw new Error('Expected the Arin Exit Rush kit');
  const { cns, cmd } = rules.charge
    ? compileCharge(source, commands, rules.charge)
    : compileStates(source, commands, rules, form?.preset);
  await mkdir(dirname(dst), { recursive: true });
  await mkdir(dst);
  try {
    for (const ext of ['air', 'def', 'snd']) await copyFile(file(ext), join(dst, name + '.' + ext));
    const base = join(dst, name + '.');
    if (form) await writeFile(base + 'sff', form.sff);
    else await copyFile(file('sff'), base + 'sff');
    await writeFile(base + 'cns', cns);
    await writeFile(base + 'cmd', cmd);
  } catch (error) {
    await rm(dst, { recursive: true, force: true });
    throw error;
  }
  return {
    status: 'ikemen-go',
    dst,
    rules,
    teamDesignOnly: Object.keys((data.mechanics ?? data).team ?? {}),
  };
}
export async function packRoster(planFile: string, src: string, out: string) {
  const data = JSON.parse(await readFile(planFile, 'utf8'));
  const plan = data.mechanics ?? data;
  if (plan.mode !== 'mixed' || !plan.fighters || Object.keys(plan.fighters).length < 2)
    throw new Error('Select at least two fighters in mixed mode');
  const ids = Object.keys(plan.fighters);
  for (const id of ids) {
    if (!['arin', 'vesper'].includes(id)) throw new Error('No kit adapter for ' + id);
    readRules(plan, id);
  }
  const dst = resolve(out);
  await mkdir(dirname(dst), { recursive: true });
  await mkdir(dst);
  try {
    const built = [];
    for (const id of ids) built.push(await buildKit(data, join(src, 'od_' + id), id, dst));
    return built;
  } catch (error) {
    await rm(dst, { recursive: true, force: true });
    throw error;
  }
}
if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { roster: { type: 'boolean' }, fighter: { type: 'string' }, out: { type: 'string' } },
    });
    if (positionals.length !== 2 || !!values.fighter === !!values.roster || !values.out)
      throw new Error(
        'Usage: npm run mechanics:pack -- PLAN.json KIT_DIR (--fighter ID | --roster) --out NEW_PARENT',
      );
    console.log(
      JSON.stringify(
        values.fighter
          ? await pack(positionals[0], positionals[1], values.fighter, values.out)
          : await packRoster(positionals[0], positionals[1], values.out),
        null,
        2,
      ),
    );
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}
