import { readFile, writeFile, mkdir, copyFile, lstat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { applyAudio, type AudioProfile } from './index.ts';

export async function loadAudio(profilePath: string) {
  const profile: AudioProfile = JSON.parse(await readFile(profilePath, 'utf8'));
  const clips: Record<string, Buffer> = Object.create(null);
  for (const name of Object.keys(profile.cues)) {
    if (!/^[a-z][a-z0-9_-]*$/i.test(name)) throw Error('Invalid cue name');
    const file = join(dirname(profilePath), name + '.wav');
    if (!(await lstat(file)).isFile()) throw Error('Expected local WAV');
    clips[name] = await readFile(file);
  }
  return { profile, clips };
}

// Never drop a fighter's existing custom bank when upgrading a legacy export.
function checkLegacyBank(bank: Buffer) {
  const fail = () => {
    throw Error('Expected original hit/guard SND bank');
  };
  if (
    bank.length < 24 ||
    bank.toString('binary', 0, 12) !== 'ElecbyteSnd\0' ||
    bank.readUInt32LE(16) !== 2 ||
    bank.readUInt32LE(20) !== 24
  )
    fail();
  let pos = 24;
  for (const group of [5, 6]) {
    if (
      pos + 16 > bank.length ||
      bank.readUInt32LE(pos + 8) !== group ||
      bank.readUInt32LE(pos + 12) !== 0
    )
      fail();
    const next = bank.readUInt32LE(pos);
    const size = bank.readUInt32LE(pos + 4);
    pos += 16 + size;
    if (!size || next !== (group === 5 ? pos : 0)) fail();
  }
  if (pos !== bank.length) fail();
}

// For trusted, flat six-file Character Engine kits with existing hit and guard cues.
export async function packAudio(profilePath: string, fighter: string, out: string) {
  const id = basename(resolve(fighter));
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id)) throw Error('Invalid fighter folder');
  const source = (ext: string) => join(fighter, id + '.' + ext);
  const audio = await loadAudio(profilePath);
  const def = await readFile(source('def'), 'utf8');
  for (const [field, ext] of Object.entries({
    sprite: 'sff',
    sound: 'snd',
    anim: 'air',
    cmd: 'cmd',
    st: 'cns',
    cns: 'cns',
  })) {
    if (
      !new RegExp('^' + field + '\\s*=\\s*' + id + '\\.' + ext + '\\s*$', 'im').test(def) ||
      !(await lstat(source(ext))).isFile()
    )
      throw Error('Expected flat Character Engine kit for ' + field);
  }
  checkLegacyBank(await readFile(source('snd')));
  const { snd, cns } = applyAudio(await readFile(source('cns'), 'utf8'), audio);
  const dir = join(out, id);
  await mkdir(out, { recursive: true });
  await mkdir(dir);
  for (const ext of ['def', 'cmd', 'air', 'sff']) await copyFile(source(ext), join(dir, id + '.' + ext));
  await writeFile(join(dir, id + '.snd'), snd);
  await writeFile(join(dir, id + '.cns'), cns);
  return { dir, cues: Object.keys(audio.clips).length };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { out: { type: 'string' } },
  });
  if (positionals.length !== 2 || !values.out)
    throw Error('Usage: npm run audio:pack -- profile.json fighter-folder --out new-parent');
  console.log(await packAudio(positionals[0], positionals[1], values.out));
}
