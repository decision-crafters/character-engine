import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compile } from '../src/exporters/mugen/index.ts';
import { readSff } from '../src/exporters/mugen/sff.ts';
import { encodeIndexedPng } from '../src/exporters/mugen/png.ts';
import { commonActions } from '../src/exporters/mugen/validate.ts';
import { fromFrames } from '../src/exporters/mugen/frames.ts';
import { impactSounds } from '../examples/renzo/fight/audio.mjs';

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
  assert.equal(readSff(files.sff).sprites.at(-1).w, 120);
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
