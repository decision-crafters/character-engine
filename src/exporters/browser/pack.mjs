import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readSff } from '../mugen/sff.ts';
import { encode, parse } from './actions.mjs';

export function validate(cfg) {
  if (
    cfg.format !== 'browser-source/1' ||
    !Array.isArray(cfg.fighters) ||
    cfg.fighters.length < 2 ||
    cfg.fighters.length > 6
  )
    throw Error('Expected browser-source/1 with 2 to 6 fighters');
  const ids = new Set();
  for (const f of cfg.fighters) {
    if (typeof f.id !== 'string' || !/^[a-z][a-z0-9_-]{0,47}$/.test(f.id) || ids.has(f.id))
      throw Error('Expected unique fighter slugs');
    ids.add(f.id);
    for (const key of ['name', 'move', 'power', 'base'])
      if (typeof f[key] !== 'string' || !f[key].trim()) throw Error('Missing ' + key + ' for ' + f.id);
    if (!/^#[0-9a-f]{6}$/i.test(f.color)) throw Error('Invalid color');
    for (const [k, limit] of [
      ['heal', 1000],
      ['drain', 3000],
    ])
      if (k in f && (!Number.isInteger(f[k]) || f[k] < 0 || f[k] > limit)) throw Error('Invalid ' + k);
  }
}

function sprites(data) {
  const pack = readSff(data);
  if (!pack.ver.startsWith('2.')) throw Error('Expected SFF v2');
  const table = {};
  for (const s of pack.sprites) {
    if (s.format !== 12 || s.depth !== 32 || s.data.toString('ascii', 1, 4) !== 'PNG')
      throw Error('Expected RGBA PNG sprites in SFF format 12');
    table[s.group + ':' + s.image] = { x: s.axisX, y: s.axisY, png: s.data };
  }
  return table;
}

export function cues(b) {
  if (b.toString('binary', 0, 12) !== 'ElecbyteSnd\0') throw Error('Invalid SND');
  const audio = new Map(),
    visited = new Set();
  for (let i = b.readUInt32LE(20); i; i = b.readUInt32LE(i)) {
    const end = i + 16 + b.readUInt32LE(i + 4);
    if (visited.has(i) || end > b.length) throw Error('Broken SND chain');
    visited.add(i);
    const group = b.readUInt32LE(i + 8);
    if ([5, 6].includes(group) && !b.readUInt32LE(i + 12)) {
      if (b.toString('ascii', i + 16, i + 20) !== 'RIFF') throw Error('Expected WAV');
      audio.set(group, b.subarray(i + 16, end).toString('base64'));
    }
  }
  if (audio.size !== 2) throw Error('Need hit S5,0 and guard S6,0');
  return [audio.get(5), audio.get(6)];
}

export async function build(cfg, root, out) {
  validate(cfg);
  if (fs.existsSync(out)) throw Error('Choose a new output directory');
  const source = fs.realpathSync(root);
  function read(file) {
    const abs = fs.realpathSync(path.resolve(source, file));
    if (!abs.startsWith(source + path.sep)) throw Error('Input outside kit');
    return fs.readFileSync(abs);
  }
  const roster = [],
    sha256 = {};
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const dest = fs.mkdtempSync(out + '.tmp-');
  function write(file, bytes) {
    fs.writeFileSync(path.join(dest, file), bytes);
    sha256[file] = createHash('sha256').update(bytes).digest('hex');
  }
  try {
    const sounds = cues(read(cfg.sounds));
    const stage = sprites(read(cfg.stage + '.sff'))['0:0'];
    if (!stage) throw Error('Expected a single background at 0,0');
    write('stage.png', stage.png);
    for (const { id, name, move, power, color, base, heal = 0, drain = 0 } of cfg.fighters) {
      const cns = read(base + '.cns').toString();
      const scale = 4 * Number(cns.match(/^xscale\s*=\s*([.\d]+)/im)?.[1]);
      if (!(scale > 0 && scale <= 4)) throw Error('Missing or invalid xscale for ' + id);
      const a = parse(read(base + '.air').toString(), cns);
      const raw = sprites(read(base + '.sff')),
        images = {};
      for (const key of new Set(Object.values(a).flatMap((m) => m.frames.map((f) => f.key)))) {
        if (!raw[key]) throw Error(id + ' missing sprite ' + key);
        images[key] = await encode(raw[key]);
      }
      const preview = a[0].frames.filter((_, i) => !(i % 18)).map((f) => images[f.key]);
      const portrait = await encode(raw['9000:1']);
      roster.push({
        id,
        name,
        move,
        power,
        color,
        heal,
        drain,
        scale,
        counter: !!a[900],
        preview,
        portrait,
        hits: a[1000].hits.length,
        boost: a[3100].hits.length,
      });
      write('fighter-' + id + '.json', JSON.stringify({ a, sprites: images }));
      console.log(id, Object.keys(images).length, 'sprites');
    }
    write('roster.json', JSON.stringify({ roster, sounds }));
    fs.writeFileSync(
      path.join(dest, 'manifest.json'),
      JSON.stringify(
        { format: 'browser-fighter/1', fighters: roster.map((x) => x.id), sha256 },
        null,
        2,
      ) + '\n',
    );
    fs.renameSync(dest, out);
  } finally {
    fs.rmSync(dest, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [manifest, kit, out] = process.argv.slice(2);
  if (!out) throw Error('Usage: npm run browser:pack -- pack.json KIT NEW_FOLDER');
  await build(JSON.parse(fs.readFileSync(manifest, 'utf8')), kit, out);
}
