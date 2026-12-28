# The Open Door • browser fighter export

The first reference cast consists of Arin, Tavi, Mara, Lumi, Vesper and Oren. Character Engine prepares fighter data. Story Director supplies the browser simulation, controls, game modes and story.

## Build from the reviewed kit

Use Node 24 and run these commands from the repository root. Extract the reviewed six-fighter Ikemen ZIP into `out/kit/` first. Its `chars/` and `stages/` folders must be directly inside that directory. The source kit, its art and the generated pack stay on your machine. No asset service is needed.

```sh
npm ci
npm test
npm run browser:pack -- examples/the-open-door/pack.json out/kit out/open-door
```

Choose a new output directory on each run. Pass that directory to the Story Director `game --pack` option. See the [Story Director repository](https://github.com/open-fighter-labs/story-director) for the companion example. Exporting a cast does not publish a game or run an engine.

## Adapt the manifest

Copy [pack.json](pack.json) to a working directory. Use paths relative to the trusted kit. The stage is the stem of a single-background SFF. Its sprite 0,0 fills the 1280 × 720 arena, with feet at y = 610. The SND supplies hit and guard cues at 5,0 and 6,0. Each fighter has a unique lowercase ID matching the rehearsal, a display name, a file stem, a signature name, a power-up name and an accent color. The browser roster follows manifest order.

Set `heal` to life restored on activation (0–1000) and `drain` to meter removed per signature hit (0–3000). Both default to zero. Action 900 identifies a counter fighter. Actions 1000 and 3100 supply base and powered combos.

| Fighter | Signature | Power-up | Hits |
| --- | --- | --- | --- |
| Arin | Exit Rush | Second Wind | 12 / 16 |
| Tavi | Carry Through | Return Line | 10 / 14 |
| Mara | Pulse Check | Second Breath | 9 / 13 |
| Lumi | Jump Cut | Second Exposure | 10 / 14 |
| Vesper | Gilded Fault | Patina Break | 10 / 14 |
| Oren | Offbeat | Dead Air | 10 / 14 |

## Supported format

This adapter reads the Open Door subset of Character Engine exports. Use two to six fighters, SFF v2 format 12 RGBA PNG sprites with foot axes and a 9000,1 portrait. AIR needs explicit per-frame boxes, zero cel offsets and the actions listed in [actions.mjs](../../src/exporters/browser/actions.mjs). CNS uses literal xscale, timed HitDef triggers and numeric damage, with optional velocity and target binding in the sample syntax. Other MUGEN controllers, palette formats, redirects and expressions need a separate adapter. Use trusted local inputs.

The exporter preserves 60 Hz collision timing, reuses selected non-contact poses on long moves and encodes WebP sprites. It writes a `browser-fighter/1` manifest, SHA-256 file digests, a background PNG, roster JSON with previews and sound cues, and one JSON file per fighter. The browser reads these files via Story Director's packaging step. Gameplay can differ from native Ikemen GO.

If you only have a PNG, start with the [fighter artwork workflow](../../SKILL.md). This converter needs the authored motion and fighting-game data.
