import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moves, common, attacks } from '../examples/renzo/ikemen/moves.mjs';
import { commands } from '../src/exporters/mugen/cmd.ts';
import { states } from '../src/exporters/mugen/cns.ts';

test('all six attacks have unique button bindings and matching states for both variants', () => {
  assert.equal(new Set(moves.map((m) => m.button)).size, 6);
  assert.equal(new Set(moves.map((m) => m.id)).size, 6);
  for (const tide of [false, true]) {
    const fighter = {
      moves: attacks(tide),
      scale: 0.28,
      actions: new Map(
        moves.map((m) => [
          m.id,
          m.frames.map((_, i) => ({
            ticks: 1,
            hit: m.active && i === m.active[0] ? [[0, 0, 1, 1]] : [],
          })),
        ]),
      ),
    };
    const cmd = commands(fighter),
      cns = states(fighter);
    for (const m of moves) {
      assert(!common.has(m.id));
      const index = cmd.indexOf('[State -1, ' + ((tide && m.tide) || m.name) + ']');
      assert(index >= 0);
      const controller = cmd.slice(index, cmd.indexOf('\n\n', index));
      assert(controller.includes('value = ' + m.id + '\n'));
      assert(controller.includes('command = "' + m.button + '"'));
      assert(cns.includes('[Statedef ' + m.id + ']'));
      if (m.cast) assert(m.cast > 0 && m.cast < m.frames.length);
      else assert(m.active[0] <= m.active[1] && m.active[1] < m.frames.length);
    }
    assert.match(cns, /projanim = 1001/);
    assert.match(cmd, /!NumProjID\(1001\)/);
  }
});

test('common states and combat samples stay within the three rendered clips', () => {
  for (const id of [
    0, 10, 11, 12, 20, 21, 40, 41, 47, 120, 130, 150, 180, 5000, 5050, 5100, 5110, 5120, 5150,
  ])
    assert(common.has(id));
  for (const frames of [...common.values(), ...moves.map((m) => m.frames)]) {
    assert(frames.length);
    assert(
      frames.every((i) => Number.isInteger(i) && ((i >= -180 && i < 324) || (i >= 400 && i < 448))),
    );
  }
});
