import { parseArgs } from 'node:util';
import { basename, join, resolve, dirname } from 'node:path';
import { readFile, mkdir, writeFile, copyFile, lstat, rm } from 'node:fs/promises';
import { buildForm } from './form.ts';
import { compileStates, type Rules } from './states.ts';

function percent(x: unknown, lo: number, hi: number) {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < lo || x > hi)
    throw new Error(`Expected percentage in ${lo}..${hi}`);
  return x;
}
export function readRules(input: unknown, id: string): Rules {
  const data = input as { mechanics?: unknown };
  const plan = (data?.mechanics ?? data) as {
    format: string;
    mode: string;
    fighters: Record<string, { rules: Record<string, Record<string, unknown>> }>;
  };
  if (plan?.format !== 'combat-mechanics/1' || !['custom', 'auto', 'off'].includes(plan.mode))
    throw new Error('Expected combat-mechanics/1');
  if (plan.mode === 'off') return { airCombo: false };
  const rules = plan.fighters?.[id]?.rules;
  if (!rules || !Object.keys(rules).length) throw new Error('No mechanics selected for ' + id);
  for (const [name, rule] of Object.entries(rules)) {
    if (!['transformation', 'air-combo'].includes(name) || rule?.support !== 'ikemen-kit')
      throw new Error('Unsupported fighter rule: ' + name);
  }
  const r = rules.transformation;
  return {
    airCombo: !!rules['air-combo'],
    form: r
      ? {
          healthPercent: percent(r.healthPercent, 1, 99),
          speedPercent: percent(r.speedPercent, 101, 150),
          damageTakenPercent: percent(r.damageTakenPercent, 101, 150),
        }
      : undefined,
  };
}

export async function pack(planFile: string, src: string, id: string, out: string) {
  const data = JSON.parse(await readFile(planFile, 'utf8'));
  const rules = readRules(data, id);
  if (!rules.form && !rules.airCombo) return { status: 'off', written: false };
  // A kit adapter owns the sprite groups, action timings and controller slots.
  // New archetypes must supply a matching implementation before export.
  const name = basename(resolve(src));
  if (id !== 'vesper' || name !== 'od_vesper')
    throw new Error('Prototype supports the od_vesper kit only');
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
  const { cns, cmd } = compileStates(await text('cns'), await text('cmd'), rules, form?.preset);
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
if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { fighter: { type: 'string' }, out: { type: 'string' } },
    });
    if (positionals.length !== 2 || !values.fighter || !values.out)
      throw new Error(
        'Usage: npm run mechanics:pack -- PLAN.json KIT_DIR --fighter vesper --out NEW_PARENT',
      );
    console.log(
      JSON.stringify(await pack(positionals[0], positionals[1], values.fighter, values.out), null, 2),
    );
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}
