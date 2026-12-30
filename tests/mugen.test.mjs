import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compile, exportFighter } from '../src/exporters/mugen/index.ts';
import { readSff, writeSff } from '../src/exporters/mugen/sff.ts';
import { encodeIndexedPng } from '../src/exporters/mugen/png.ts';
import { commonActions } from '../src/exporters/mugen/validate.ts';
import { fromFrames } from '../src/exporters/mugen/frames.ts';
import { impactSounds } from '../examples/renzo/fight/audio.mjs';

import {
  checkRequired,
  poses,
  prepareFighter,
  requiredIds,
  throwIds,
} from '../src/exporters/mugen/standard.ts';
import { runInNewContext } from 'node:vm';
import { createCanvas } from '@napi-rs/canvas';

import { addReactions } from '../src/exporters/mugen/reactions.mjs';

const palette = [
  [0, 0, 0],
  [44, 88, 99],
];
const png = encodeIndexedPng(25, 25, new Uint8Array(625).fill(1), palette);
function fixture() {
  const base = { group: 8, image: 2, ticks: 3, hurt: [[-10, -20, 11, 0]], hit: [] };
  const actions = new Map(commonActions.map((id) => [id, [base]]));
  actions.set(315, [base, { ...base, ticks: -1, hit: [[10, -18, 24, -11]] }]);
  const sprite = { axisX: 11, axisY: 24, w: 25, h: 25, png, pal: 0 };
  return {
    id: 'brass',
    display: 'Brass',
    author: 'Test',
    scale: 1,
    palette,
    actions,
    sprites: [
      { ...sprite, group: 8, image: 2 },
      ...[0, 1].map((image) => ({ ...sprite, group: 9000, image })),
    ],
    moves: [{ id: 315, button: 'z', name: 'Backfist', damage: 37 }],
  };
}
test('alternate fighter uses authored timing, axes and bindings without a sound pack', () => {
  const files = compile(fixture());
  assert.deepEqual(Object.keys(files).sort(), ['air', 'cmd', 'cns', 'def', 'sff']);
  assert.match(files.def, /mugenversion = 1.1/);
  assert.match(files.cmd, /command = "z"\ntrigger1/);
  assert.match(files.cns, /type = HitDef\ntrigger1 = Time = 3/);
  assert.match(files.cns, /damage = 37,0/);
  assert.match(files.air, /Clsn1\[0\] = 10, -18, 24, -11/);
  const { sprites } = readSff(files.sff);
  assert.equal(sprites[0].axisY, 24);
  assert.deepEqual(sprites[0].data, png);
});
test('custom hit and guard sounds use two linked WAV entries', () => {
  const files = compile({ ...fixture(), sounds: impactSounds() });
  const snd = files.snd;
  assert.match(files.def, /sound = brass.snd/);
  assert.match(files.cns, /hitsound = S5,0/);
  assert.equal(snd.readUInt32LE(16), 2);
  let at = snd.readUInt32LE(20);
  for (const group of [5, 6]) {
    assert.equal(snd.readUInt32LE(at + 8), group);
    assert.equal(snd.toString('ascii', at + 16, at + 20), 'RIFF');
    at = snd.readUInt32LE(at);
  }
  assert.equal(at, 0);
});
test('reject invalid exports before writing files', () => {
  for (const change of [
    (f) => (f.id = '../bad'),
    (f) => f.actions.delete(5120),
    (f) => f.sprites.shift(),
    (f) => (f.actions.get(5160)[0].ticks = -1),
    (f) => (f.moves[0].button = 'o'),
    (f) => (f.actions.get(315)[1].hit = []),
    (f) => (f.moves[0].cancelFrom = [999]),
    (f) => (f.moves[0].shot = { action: 999, tick: 1, speed: 3, y: -10 }),
  ]) {
    const f = fixture();
    change(f);
    assert.throws(() => compile(f));
  }
});
test('import Three-Fighter axes and exact per-frame boxes, reporting the placeholders', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ce-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, 'face.png'), png);
  const moves = [0, 20, 310].map((group) => ({
    name: 'move' + group,
    group,
    loop: group < 200,
    frames: [
      {
        sprite: 'face.png',
        image: 0,
        size: [25, 25],
        axis: [12, 24],
        boxes: { c2: [[-8, -21, 7, 0]], c1: group === 310 ? [[4, -8, 13, -2]] : [] },
      },
    ],
  }));
  const file = join(dir, 'frames.json');
  await writeFile(file, JSON.stringify({ palette, moves, ikemen: { portrait: 'face.png' } }));
  const { fighter, placeholders } = await fromFrames(file, 'opal');
  assert(placeholders.includes(5120) && !placeholders.includes(21));
  const files = compile(fighter);
  assert.match(files.air, /Clsn1\[0\] = 4, -8, 13, -2/);
  assert.equal(readSff(files.sff).sprites.find((s) => s.group === 9000 && s.image === 1).w, 120);
});

test('a projectile cast uses the scaled hand at release and its own collision action', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ce-cast-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, 'face.png'), png);
  const cel = {
    sprite: 'face.png',
    image: 0,
    size: [25, 25],
    axis: [12, 24],
    boxes: { c2: [[-8, -21, 7, 0]], c1: [] },
  };
  const release = { ...cel, image: 1, bones: { handl: [60, -120] } };
  const cast = {
    name: 'cast',
    group: 240,
    loop: false,
    frames: [cel, release],
    projectile: { tick: 1, speed: 5.5, damage: 65 },
  };
  const moves = [{ name: 'idle', group: 0, loop: true, frames: [cel] }, cast];
  const file = join(dir, 'frames.json');
  async function load() {
    await writeFile(
      file,
      JSON.stringify({ palette, moves, ikemen: { portrait: 'face.png', scale: 0.5 } }),
    );
    return (await fromFrames(file, 'opal')).fighter;
  }
  const fighter = await load();
  assert.deepEqual(fighter.moves[0].shot, { action: 6240, tick: 1, speed: 5.5, x: 30, y: -60 });
  assert.equal(fighter.moves[0].damage, 65);
  assert(fighter.actions.get(240).every((c) => !c.hit.length));
  const files = compile(fighter);
  assert.match(files.cns, /offset = 30,-60/);
  assert.equal(readSff(files.sff).sprites.filter((s) => s.group === 6240).length, 2);
  cast.loop = true;
  await assert.rejects(load, /grounded projectile/);
  cast.loop = false;
  cast.projectile.tick = 0;
  await assert.rejects(load, /handl/);
  cast.projectile.tick = 1;
  cel.boxes.c1.push([1, -5, 5, -1]);
  await assert.rejects(load, /grounded projectile/);
});

test('common AIR alone is insufficient, default export adds every required sprite and reports estimates', () => {
  const f = fixture();
  assert.equal(checkRequired(f.sprites).length, 63);
  const { fighter, report } = prepareFighter(f);
  assert.equal(report.added, 63);
  assert.equal(report.approximations.length, 23);
  assert.equal(report.estimatedAnchors.length, 20);
  assert.equal(f.sprites.length, 3);
  const decoded = readSff(compile(f).sff);
  assert.deepEqual(checkRequired(decoded.sprites), []);
  assert.equal(new Set(decoded.sprites.map((s) => [s.group, s.image].join())).size, 66);
  assert.equal(prepareFighter(fighter).report.added, 0);
  assert.throws(() => compile(f, true), /Missing reaction pose 5000,0/);
});

test('strict export uses authored pose pixels, preserves custom axes and rejects gaps and invalid anchors', () => {
  const f = fixture();
  const base = f.sprites[0];
  f.throwAnchors = {};
  for (const { group, image } of poses) {
    f.sprites.push({ ...base, group, image });
    f.throwAnchors[[group, image].join()] = { mid: [10, 13], head: [15, 3] };
  }
  f.sprites.push({ ...base, group: 5001, image: 0, axisX: -2, axisY: 14 });
  const { sprites } = readSff(compile(f, true).sff);
  const axes = (g) =>
    sprites.filter((s) => s.group === g && s.image === 0).map((s) => [s.axisX, s.axisY]);
  assert.deepEqual(axes(5000), [[11, 24]]);
  assert.deepEqual(axes(5001), [[-2, 14]]);
  assert.deepEqual(axes(5002), [[15, 3]]);
  assert.deepEqual(axes(5071), [[10, 13]]);
  assert.deepEqual(axes(5021), []);
  assert.deepEqual(checkRequired(sprites), []);
  f.throwAnchors['5000,0'].head = [1, 50000];
  assert.throws(() => compile(f), /Invalid anchors/);
  delete f.throwAnchors['5000,0'];
  assert.throws(() => compile(f, true), /Missing anchors/);
});

test('RGBA poses yield full-color variants using author-specified anchors', () => {
  const f = fixture(),
    c = createCanvas(25, 25);
  c.getContext('2d').fillRect(0, 0, 12, 22);
  const rgba = c.toBuffer('image/png');
  f.sprites.push({ ...f.sprites[0], group: 5070, image: 20, format: 12, png: rgba });
  assert.throws(() => compile(f), /explicit throwAnchors/);
  f.throwAnchors = { '5070,20': { mid: [9, 12], head: [12, 6] } };
  const { sprites } = readSff(compile(f).sff);
  const s = sprites.find((s) => s.group === 5071 && s.image === 20);
  assert.equal(s.format, 12);
  assert.equal(s.depth, 32);
  assert.deepEqual(s.data, rgba);
  assert.equal(s.axisX, 9);
});

test('offline inspector agrees with exporter, checks distinct IDs and rejects truncated directories', async () => {
  const page = await readFile('docs/throw-check.html', 'utf8');
  const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
  const api = runInNewContext(script + '\n;({required,throwIds,inspect})', {
    document: { getElementById: () => ({}) },
  });
  assert.deepEqual([...api.required].sort(), [...requiredIds].sort());
  assert.deepEqual([...api.throwIds], throwIds);
  assert.equal(new Set(requiredIds).size, 63);
  assert.equal(throwIds.length, 11);
  const file = compile(fixture()).sff;
  const result = await api.inspect(new Blob([file]));
  assert.equal(result.found.length, 63);
  await assert.rejects(api.inspect(new Blob([file.subarray(0, 530)])), /directory/);
  await assert.rejects(api.inspect(new Blob([Buffer.alloc(128)])), /header/);
  file[15] = 1;
  await assert.rejects(api.inspect(new Blob([file])), /version 2/);
});

test('upgrade an illustrated kit without overwriting the original, require all authored poses', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ce-reactions-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const image = createCanvas(25, 25);
  image.getContext('2d').fillRect(1, 1, 20, 20);
  const rgba = image.toBuffer('image/png');
  const source = writeSff(
    [{ ...fixture().sprites[0], format: 12, png: rgba }],
    [{ group: 1, item: 1, colors: palette }],
  );
  const input = join(dir, 'in.sff'),
    output = join(dir, 'new.sff'),
    manifest = join(dir, 'poses.json');
  await writeFile(input, source);
  await writeFile(join(dir, 'p.png'), rgba);
  const entries = Object.fromEntries(
    poses.map(({ group, image }) => [
      [group, image].join(),
      { file: 'p.png', axis: [11, 24], mid: [12, 13], head: [13, 2] },
    ]),
  );
  await writeFile(manifest, JSON.stringify(entries));
  assert.deepEqual(await addReactions(input, manifest, output), { original: 1, added: 63, total: 64 });
  const { sprites } = readSff(await readFile(output));
  assert.equal(sprites.find((s) => s.group === 5072).axisY, 2);
  assert.deepEqual(checkRequired(sprites), []);
  await assert.rejects(addReactions(input, manifest, input), /EEXIST/);
  await assert.rejects(addReactions(output, manifest, input), /replace existing/);
  entries['5010,0'].file = '../p.png';
  await writeFile(manifest, JSON.stringify(entries));
  await assert.rejects(addReactions(input, manifest, output), /5010,0/);
  assert.deepEqual(await readFile(input), source);
});

test('an authored audio profile replaces the legacy pair and keeps normal damage and guard behavior', () => {
  const clips = impactSounds();
  const audio = {
    profile: {
      format: 'fighter-audio/1',
      cues: { hit: [5, 0], guard: [6, 0], call: [10, 0] },
      play: [{ state: 315, tick: 0, channel: 0, cue: 'call' }],
      contacts: [],
    },
    clips: { ...clips, call: clips.guard },
  };
  const f = fixture();
  const plain = compile(f);
  const voice = compile({ ...f, audio });
  for (const key of ['air', 'cmd', 'sff']) assert.deepEqual(voice[key], plain[key]);
  assert.match(voice.def, /sound = brass.snd/);
  assert.match(voice.cns, /hitsound = S5,0\nguardsound = S6,0/);
  assert.match(voice.cns, /type = PlaySnd\ntrigger1 = Time = 0\nvalue = S10,0/);
  assert.ok(voice.cns.indexOf('type = PlaySnd') < voice.cns.indexOf('type = HitDef'));
  assert.equal(voice.snd.readUInt32LE(16), 3);
  assert.throws(() => compile({ ...f, audio, sounds: clips }), /either audio or sounds/);
});
test('disk exports require preflight by default and keep offline drafts untested', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ce-preflight-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await assert.rejects(exportFighter(fixture(), dir, false, { game: '' }), /IKEMEN_GAME/);
  const draft = await exportFighter(fixture(), dir, false, { preview: true });
  assert.equal(draft.preflight, 'untested');
  assert.deepEqual(checkRequired(readSff(await readFile(join(draft.dir, 'brass.sff'))).sprites), []);
  assert.match(
    await readFile(join(draft.dir, 'brass.cns'), 'utf8'),
    /\[State 180, Hold victory pose\]\ntype = Null/,
  );
  await assert.rejects(exportFighter(fixture(), dir, false, { preview: true }), /EEXIST/);
});
