# MUGEN character exporter

The exporter builds a folder for one fighter from indexed sprites and timed actions. It targets MUGEN 1.1 and has been tested with Ikemen GO on Linux. It runs without a Three-Fighter checkout.

## Import an existing Three-Fighter render

Run from the Character Engine root with a trusted local render directory.

```sh
npm run engine -- mugen ../render/frames.json --id my_fighter --out out/ikemen/chars
```

Use the original indexed PNGs with their shared palette, per-frame axes, `boxes.c1` and `boxes.c2`, idle action 0 and a 25 × 25 indexed portrait. The importer copies the source sprites and boxes verbatim. It scales the small portrait to 120 × 120 for the versus screen. It skips Three-Fighter's optional postprocessing. For hand-drawn portraits or different visual effects, supply the finished sprites to the TypeScript API.

Each source frame is one game tick. Attack actions in 200–4999 with an attack box map by ascending ID to x, y, z, a, b and c. A launch uses the source tick, velocity and gravity. The importer reports missing common actions and temporarily fills them with idle. Replace these poses before treating the import as a finished fighter. For example, the Bennu test used idle, walk, Wing Slash and Phoenix Rise. The test checked file interoperability and a CPU match.

For a grounded projectile like [Blue Comet](../../../examples/three/fighters/renzo/moves/blue_comet.json), include `projectile` with zero-based `tick`, positive `speed` and `damage`. Use an action ID in 200–2999. Supply `bones.handl` as an [x, y] pair in sprite pixels relative to the axis on the release frame. The importer scales the origin into game units. Keep the casting clip non-looping, with no launch or melee boxes. Reserve group and action `6000 + action ID` for the two projectile sprites and their own collision boxes.

## Author a fighter

Use [Fighter](types.ts) and [exportFighter](index.ts) from Node.js 24. See the [Renzo adapter](../../../examples/renzo/ikemen/export.mjs), [attack definitions](../../../examples/renzo/ikemen/moves.mjs) and [small test fixture](../../../tests/mugen.test.mjs).

```ts
import { exportFighter, type Fighter } from './src/exporters/mugen/index.ts';

export async function save(fighter: Fighter) {
  return exportFighter(fighter, 'out/ikemen/chars');
}
```

- Supply shared 8-bit palette PNGs with transparent index 0. Each sprite has its own origin in pixels. For grounded poses, keep a stable ground baseline between the feet. Include portraits 9000,0 and 9000,1.
- Each action maps to ordered cels with sprite IDs, duration and boxes. Coordinates are unscaled pixels relative to the sprite axis, positive right and down. Use `hit` for Clsn1 and `hurt` for Clsn2. See [rig sampling](hitboxes.ts) for OpenBone. Keep landing actions 5160 and 5170 finite so defeat can resolve.
- Supply standing attacks with unique buttons, damage and optional cancel sources, dash speed, launch or projectile parameters. The first active box triggers melee contact. Place a projectile's boxes on its own action. Common movement and get-hit behavior use the installed engine's common states. The template assumes 320 × 240 game coordinates, a humanoid stance and six attack buttons. Review size, reach and physics for other proportions.
- Optionally pass `sounds.hit` and `sounds.guard` as PCM WAV buffers with canonical 44-byte headers. Omitting them uses the game's common sound bank.
- `compile(fighter)` validates the data and checks SFF round-trip consistency in memory. `exportFighter` also writes the DEF, AIR, CMD, CNS, SFF v2.01 and optional SND files. Use a clean output directory.

## Compatibility checks

Run the [Quick VS and input tests](../../../README.md#rebuild-and-test). Inspect movement, hit timing and victory. For native MUGEN 1.1, load both characters in a test installation, play a round and check the engine log. In Fighter Factory, open each DEF, inspect the palette and axes, check portraits 9000,0 and 9000,1, step through action 200 and the specials with collision boxes enabled, and audition sounds 5,0 and 6,0. These last two checks require the corresponding applications and remain unverified.

[Third-party notices](NOTICE.txt)
