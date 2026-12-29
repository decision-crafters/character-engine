import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createCanvas } from '@napi-rs/canvas';
import { parse } from '../src/exporters/browser/actions.mjs';
import { validate, cues, build } from '../src/exporters/browser/pack.mjs';
import { writeSnd } from '../src/exporters/mugen/snd.ts';
import { writeSff } from '../src/exporters/mugen/sff.ts';

const attacks = [200, 210, 220, 230, 1000, 3100];
const actions = [0, 11, 20, 21, 41, 44, 130, 180, ...attacks, 3000, 3010, 5000, 5050, 5110, 5120];
const air = actions
  .map((id) => '[Begin Action ' + id + ']\nClsn1[0] = 0,-12,44,0\nClsn2[0] = -8,-16,8,0\n0,0,0,0,4')
  .join('\n');
const cns =
  'xscale = 0.22\n' +
  attacks
    .map((id) => '[Statedef ' + id + ']\ntype = HitDef\ntrigger1 = Time = 1\ndamage = 24,0')
    .join('\n');
const config = JSON.parse(fs.readFileSync('examples/the-open-door/pack.json'));
test('browser metadata accepts the reference cast and rejects duplicate IDs or invalid powers', () => {
  validate(config);
  const f = config.fighters[0];
  assert.throws(() => validate({ ...config, fighters: [f, f] }), /unique/);
  assert.throws(() => validate({ ...config, fighters: [f, { ...f, id: 'other', heal: -1 }] }), /heal/);
  assert.throws(() => validate({ ...config, fighters: [f, { ...f, id: '../file' }] }), /unique/);
});
test('extracts authored collision frames and rejects unsupported or missing data', () => {
  const a = parse(air.replaceAll('\n', '\r\n'), cns);
  assert.equal(a[200].frames.length, 4);
  assert.deepEqual(a[200].frames[1].box, [0, -12, 44, 0]);
  assert.deepEqual(a[200].hits, [[1, 24]]);
  assert.throws(() => parse(air, cns.replace('Time = 1', 'Time = 4')), /unmatched/);
  assert.throws(() => parse(air.replace('0,0,0,0,4', '0,0,1,0,4'), cns), /Unsupported/);
  assert.throws(() => parse('', cns), /Missing AIR/);
});
function sound() {
  const wav = Buffer.alloc(48);
  wav.write('RIFF');
  wav.writeUInt32LE(40, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(44100, 24);
  wav.writeUInt32LE(88200, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(4, 40);
  return writeSnd(wav, wav);
}
test('SND cues reject cycles and truncation', () => {
  const snd = sound();
  assert.equal(cues(snd).length, 2);
  assert.throws(() => cues(snd.subarray(0, -1)), /Broken/);
  snd.writeUInt32LE(24, 24);
  assert.throws(() => cues(snd), /Broken/);
});
test('packs a local two-fighter fixture and refuses overwrites', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fighter-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const png = createCanvas(16, 16).toBuffer('image/png');
  const file = writeSff(
    [0, 9000].map((group) => ({
      group,
      image: group ? 1 : 0,
      format: 12,
      w: 16,
      h: 16,
      axisX: 8,
      axisY: 16,
      png,
      pal: 0,
    })),
    [],
  );
  for (const [ext, bytes] of Object.entries({ air, cns, sff: file, snd: sound() }))
    fs.writeFileSync(path.join(root, 'fighter.' + ext), bytes);
  const fighters = config.fighters.slice(0, 2).map((f) => ({ ...f, base: 'fighter' }));
  const cfg = { ...config, fighters, stage: 'fighter', sounds: 'fighter.snd' };
  const out = path.join(root, 'out');
  await build(cfg, root, out);
  const list = JSON.parse(fs.readFileSync(path.join(out, 'roster.json')));
  assert.equal(list.roster[0].scale, 0.88);
  assert.equal(list.roster[1].hits, 1);
  assert.ok(fs.existsSync(path.join(out, 'manifest.json')));
  await assert.rejects(build(cfg, root, out), /new output/);
  await assert.rejects(build({ ...cfg, stage: 'missing' }, root, path.join(root, 'bad')));
  assert.ok(!fs.existsSync(path.join(root, 'bad')));
});
