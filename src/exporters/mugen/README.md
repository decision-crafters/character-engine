# MUGEN character exporter

The exporter builds a folder for one fighter from indexed sprites and timed actions. It targets MUGEN 1.1 and has been tested with Ikemen GO on Linux. It runs without a Three-Fighter checkout.

[Fighter Audio](../../audio/README.md) adds a named WAV bank and state-specific cues. Supply either an audio profile or the legacy hit and guard pair.

## Import an existing Three-Fighter render

Run from the Character Engine root with a trusted local render directory. Set `IKEMEN_GAME` and install the [checked export prerequisites](../../../benchmark/README.md#checked-export) first. All normal disk exports require strict FightCheck and two controlled throws. Use a fresh destination. Add `--record` for video or `--preview` for an untested offline draft. The TypeScript fourth argument accepts `{game, record, preview}`. In-memory `compile` only builds files. Estimates and action placeholders still need artwork review, even when a runtime check passes.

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

## Required throw sprites

An attacker's custom animation can refer to the opponent's sprites directly. For example, Kung Fu Man's action 820 uses 11 different keys. A fighter can have a working AIR action 5000 and still disappear during this move.

The [Elecbyte standard](https://mugen-net.work/wiki/index.php/M.U.G.E.N_Documentation:The_Sprite_Standard) specifies these 23 base poses. Supply PNGs facing right. Keep the same scale as the other sprites.

| Group | Image numbers | Pose | Base axis |
| --- | --- | --- | --- |
| 5000 | 0, 10, 20 | Standing high hit, increasing recoil | Feet |
| 5010 | 0, 10, 20 | Standing low hit, increasing bend | Feet |
| 5020 | 0, 10, 20 | Crouching hit | Feet |
| 5030 | 0, 10, 20, 30, 40, 50 | Recoil through horizontal to falling head first | Projected feet |
| 5040 | 0, 10, 20 | Impact, prone and hit while down | Ground contact |
| 5060 | 0, 10 | Vertical, head up then down | Projected feet |
| 5070 | 0, 10, 20 | Forward throw through horizontal | Projected feet |

For each pose except 5020, group + 1 reuses the pose around the waist and group + 2 around the head. Measure from the cropped PNG's top left, positive right and down. These 40 variants bring the total to 63. The exporter preserves already supplied entries.

### Indexed fighters

Use the base groups and image numbers in your sprite records. For Three-Fighter input put the anchor map under `ikemen.throwAnchors` in frames.json. For the TypeScript API put it on `fighter.throwAnchors`. Each key names a base pose, for example `{"5000,0":{"mid":[92,141],"head":[103,30]}}`. Use your own measurements. For an indexed preview, missing base IDs use samples from common reactions, and missing anchors use silhouette estimates from the engine's filter-0 indexed PNGs. See `exportFighter(...).reactions` in the resolved result. Reused poses may have the wrong orientation. Author them before sharing.

```sh
npm run engine -- mugen ../render/frames.json --id my_fighter --strict-reactions --out out/release
```

Strict mode refuses missing base poses or missing anchors needed to generate variants. The API equivalents are `compile(fighter, true)` and `exportFighter(fighter, root, true)`. Check reported common action placeholders separately. Strict validation cannot judge artwork.

### Existing full-color kits

For a trusted Character Engine SFF v2 with unlinked format 12 RGBA PNGs and one palette, put the missing cropped 8-bit RGBA PNGs next to a JSON manifest. Supply every missing base ID. An entry looks like this.

```json
{
  "5000,0": {"file":"high-light.png","axis":[90,280],"mid":[92,141],"head":[103,30]}
}
```

Use simple filenames without paths. For existing base poses needing variants, supply just the missing anchor data. Group 5020 only needs file and axis when missing. The command refuses to replace an existing file or pose. It normalizes the unused zero palette in legacy RGBA packs.

```sh
npm run fighter:prepare -- --game "$IKEMEN_GAME" --fighter work/medic --reactions reactions.json --out out/release/chars --record
```

Open [Throw Check](../../../docs/throw-check.html) locally. The checked command builds a new copy and tests P1 Kung Fu Man holding forward plus Y at point-blank range against P2. The low-level `mugen:reactions` utility only builds a sprite archive. Inspect the grip, airborne flip, ground contact, damage and recovery. Run a clean CPU round separately. Neither this command nor the checker certifies native MUGEN or editor compatibility.
