import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyAudio } from '../src/audio/index.ts';
import { loadAudio, packAudio } from '../src/audio/pack.ts';
import { writeBank, writeSnd } from '../src/exporters/mugen/snd.ts';
import { cues } from '../src/exporters/browser/pack.mjs';

const dir = 'examples/the-open-door/arin-audio';
const arin = await loadAudio(dir + '/profile.json');
function state(id, n = 0) {
  return (
    '[Statedef ' +
    id +
    ']\ntype = S\n\n' +
    ('[State ' + id + ', Strike]\ntype = HitDef\nhitsound = S5,0\nguardsound = S6,0\n').repeat(n)
  );
}
const cns =
  [-3, 191, 180, 200, 210, 220, 230, 1000, 3100, 3000]
    .map((id) => state(id, id === 1000 ? 12 : id === 3100 ? 16 : id < 200 || id === 3000 ? 0 : 1))
    .join('') + '[State 3000, Pause]\ntype = SuperPause\nsound = S5,0\n';
test('Arin audio references and WAV payloads round trip, including browser defaults', () => {
  const { cns: result, snd } = applyAudio(cns, arin);
  assert.match(result, /sound = S7,1/);
  assert.match(result, /value = S10,3/);
  assert.equal(result.match(/type = PlaySnd/g).length, 18);
  assert.equal(result.match(/hitsound = S5,2/g).length, 3);
  assert.equal(snd.readUInt32LE(16), 19);
  let at = snd.readUInt32LE(20);
  for (const [name, [group, index]] of Object.entries(arin.profile.cues)) {
    assert.equal(snd.readUInt32LE(at + 8), group);
    assert.equal(snd.readUInt32LE(at + 12), index);
    const end = at + 16 + snd.readUInt32LE(at + 4);
    assert.deepEqual(snd.subarray(at + 16, end), arin.clips[name]);
    at = snd.readUInt32LE(at);
    assert.equal(at, end === snd.length ? 0 : end);
  }
  assert.equal(at, 0);
  assert.deepEqual(
    cues(snd),
    [arin.clips.hit, arin.clips.guard].map((b) => b.toString('base64')),
  );
});
test('reject broken mappings and unsafe CNS input', () => {
  for (const [edit, error] of [
    [(p) => (p.cues.jab = [5, 0]), /duplicate/],
    [(p) => (p.play[0].state = 999), /Missing/],
    [(p) => (p.play[0].tick = '0\nvalue=0'), /Invalid audio/],
    [(p) => p.play.push(p.play[0]), /collision/],
    [(p) => (p.play[0].cue = 'unknown'), /Unknown/],
    [(p) => p.contacts[4].hit.pop(), /count/],
    [(p) => (p.cues.ko = [11, 1]), /KO/],
  ]) {
    const profile = structuredClone(arin.profile);
    edit(profile);
    assert.throws(() => applyAudio(cns, { ...arin, profile }), error);
  }
  assert.throws(() => applyAudio(cns + 'type = PlaySnd\n', arin), /clean/);
  assert.throws(() => writeBank([{ group: 5, item: 0, wav: Buffer.alloc(50) }]), /PCM WAV/);
});
test('pack a fresh folder without overwriting the source or an existing result', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'fighter-audio-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const src = join(root, 'boxer'),
    out = join(root, 'export');
  await mkdir(src);
  const original = writeSnd(arin.clips.hit, arin.clips.guard);
  const def =
    '[Files]\ncmd = boxer.cmd\nst = boxer.cns\ncns = boxer.cns\nsprite = boxer.sff\nanim = boxer.air\nsound = boxer.snd\n';
  for (const [ext, data] of Object.entries({
    def,
    cmd: 'x',
    air: 'air',
    sff: 'sprites',
    snd: original,
    cns,
  }))
    await writeFile(join(src, 'boxer.' + ext), data);
  const pack = () => packAudio(dir + '/profile.json', src, out);
  const result = await pack();
  assert.equal(result.cues, 19);
  assert.equal((await readFile(join(result.dir, 'boxer.snd'))).readUInt32LE(16), 19);
  assert.deepEqual(await readFile(join(src, 'boxer.snd')), original);
  assert.equal(await readFile(join(src, 'boxer.cns'), 'utf8'), cns);
  await assert.rejects(pack(), /EEXIST/);
  await writeFile(join(src, 'boxer.snd'), await readFile(join(result.dir, 'boxer.snd')));
  await assert.rejects(pack(), /original hit/);
  original.writeUInt32LE(99, 32);
  await writeFile(join(src, 'boxer.snd'), original);
  await assert.rejects(pack(), /original hit/);
});

test('Tavi reserves the catch for a reversal and scores both counter routes', async () => {
  const tavi = await loadAudio('examples/the-open-door/tavi-audio/profile.json');
  const source =
    [-3, 191, 180, 200, 210, 220, 230].map((id) => state(id, id >= 200 ? 1 : 0)).join('') +
    state(900) +
    '[State 900, Read]\ntype = ReversalDef\nhitsound = S6,0\n' +
    state(1000, 10) +
    state(3100, 14) +
    state(3000) +
    '[State 3000, Flash]\ntype = SuperPause\nsound = S5,0\n';
  const { cns, snd } = applyAudio(source, tavi);
  assert.equal(snd.readUInt32LE(16), 18);
  assert.match(cns, /ReversalDef\nhitsound = S6,1/);
  assert.doesNotMatch(cns.split('[Statedef 900]')[1].split('[Statedef 1000]')[0], /PlaySnd/);
  assert.match(cns, /SuperPause\nsound = S7,2/);
  assert.equal(cns.match(/hitsound = S5,3/g).length, 3);
  assert.equal(cns.match(/value = S10,5/g).length, 1);
  assert.equal(cns.match(/value = S10,6/g).length, 1);
  assert.deepEqual(
    cues(snd),
    [tavi.clips.hit, tavi.clips.guard].map((b) => b.toString('base64')),
  );
});
