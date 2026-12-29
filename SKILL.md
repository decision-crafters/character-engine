---
name: character-engine
description: Create an original fighter from a brief or reference image, guide the first guard drawing, render the included Three.js fighters, prepare transparent PNG cutouts, check artwork before rendering, build and review OpenBone rigs, render individual poses and animated sprite sequences, and export AnimSpec packs or playable fighting game characters, including mixed fighting styles, MUGEN 1.1 sprite and throw checks, IKEMEN GO playtests, per-fighter Kung Fu Man benchmarks and browser packs for Story Director.
---

# Character Engine

Use a checkout with Node.js 24 and run commands from its root. Read README.md for file formats and tool requirements. Use only trusted local artwork and scripts.

## Optional combat mechanics

Use [the mechanics guide](src/mechanics/README.md). Keep base kits unchanged and apply voice packs first. For mixed fighting styles, use Story Director’s reviewed `combat-mechanics/1` plan and `npm run mechanics:pack -- PLAN.json KIT_ROOT --roster --out NEW_FOLDER`. Verify the style and adapter for every selected fighter. Arin can use powerhouse. Vesper can use crossover or patina. Other combinations remain proposals.

Test both sides in one isolated IKEMEN GO match. Try charge release, interruption, full meter, a normal attack and the powered rush. Check the launcher on hit, guard, miss and insufficient meter. For patina, also check the health threshold and round reset. Report FightCheck findings. Separate scripted demonstrations from CPU rounds, record the inputs and engine results, and stop for review before adding more fighters. Keep team mechanics and other runtimes separate.

## Gimmicks and boss frames

When a creator requests gimmicks, derive at least three distinct mechanics from the backstory unless the creator specifies another count. Read the Story Director plan and frame brief. For each mechanic automatically create four fighter poses and four separate transparent effect frames in each of anticipation, active motion and recovery. Use a consistent foot origin, retain the existing base moves, and give each move a recognizable warning and a counter. A recolor alone does not count as another ability.

Follow [the Last Warden reference](src/mechanics/README.md#the-last-warden) for the voiced Vesper variant. Validate the sprite groups, durations, attack boxes, collisions, cooldowns and guard response. Compare the generated PNG count with the brief and show a real IKEMEN GO replay. Label any reused poses, design-only abilities and untested controls. Keep rendered media outside Git.

## Fighter Audio

For character voices or custom effects, follow [Fighter Audio](src/audio/README.md). Use permitted recordings or generated WAVs. Bind movement and lines to state ticks and impacts to contact results. Keep the original kit and export into a fresh folder. Compare matched inputs with music off, check for interruptions and distinguish tested cues from unplayed ones. Review one fighter at a time. The current browser pack uses only hit and guard.

## Default MUGEN fighter workflow

For every new playable fighter, target MUGEN 1.1 and IKEMEN GO unless the user requests another target. Keep the character independent of a particular story or roster. Follow the [exporter guide](src/exporters/mugen/README.md) and preserve original files.

1. At rig setup, mark the head center, waist, and ground between the feet. Track landmarks through motion and subtract each crop offset. Save the anchors in sprite pixels. Use a ground contact point for prone art and the projected standing baseline for airborne poses.
2. Author the 23 standard poses alongside guard, locomotion, defense, attacks, knockdown, recovery, intro and victory. Include standing high and low hits, crouching hits, falling, prone, vertical and forward throws. Review the silhouettes, joints and draw order before export. Keep both portraits and frame-level attack and hurt boxes.
3. Use the shared exporter. It preserves supplied sprites and adds missing required keys. Any action placeholders, pose approximations or estimated anchors mean **preview only**. Replace them before release. Use `--strict-reactions` for the final indexed build or the explicit manifest command `npm run mugen:reactions` for an existing illustrated RGBA kit. Keep generated fighters and recordings outside Git.
4. Run `npm test` and open [Throw Check](docs/throw-check.html) on the final SFF. Require 63 distinct required sprite IDs and 11 Kung Fu Throw IDs. Check anchors visually. Numbered AIR actions cannot supply missing SFF entries.
5. Test one fighter at a time in IKEMEN GO. Use stock Kung Fu Man as P1 and the new fighter as P2. Walk to touching distance and hold forward plus Y (default P1 keyboard S). Verify action 820, every lift and release pose, fall, damage and return to control. Check stage edges and repeat on the Training Room stage if the camera clips. Record a separate clean CPU round through the result. Never change the opponent or force the winner.
6. Provide the fighter, replay and compatibility report for review before moving to the next fighter when requested. Report native MUGEN 1.1 and Fighter Factory results separately. A sprite count, browser demo or IKEMEN GO run alone cannot establish universal compatibility.

## Benchmark every new playable fighter

1. Read the [shared benchmark](benchmark/README.md). Reuse or create one fighter-profile/1 per character. Preserve requested combo and power levels, a measurable hit target and the actual CNS state mappings. Treat settings as design intent. Never impose Arin’s targets on another fighter.
2. After the separate throw test, run the preflight and ten level-8 CPU rounds against stock Kung Fu Man. Use five fights per side and capture video for review. Run verify on the evidence directory. Keep all results, including losses and draws.
3. Review guard, recovery, specials, power-ups, combination length, warnings and camera behavior. Report missing observations separately from actual failures. Preserve the profile with the report and supply the evidence directory to Story Director. Keep qualification outside the story. At a requested checkpoint, stop for review before the next fighter.

## Hand off a browser roster to Story Director

For a browser game with authored moves, read [The Open Door guide](examples/the-open-door/README.md) and inspect [its manifest](examples/the-open-door/pack.json). Check the requested fighter IDs against the approved rehearsal. Use the existing cast if supplied. If only artwork is available, follow the guard and motion workflow below before attempting export.

1. Locate a trusted extracted kit with the matching AIR, CNS, RGBA SFF, sound cues and stage. Keep the kit in ignored storage. Check the supported subset and stop with a specific mismatch if the files are incompatible.
2. Copy the example manifest when adapting another cast. Match move names, contact windows, counter timing and power effects to the reviewed fighter data. Inspect jumping feet, airborne contacts and reaction poses before signing off.
3. Run `npm test` and `npm run browser:pack -- examples/the-open-door/pack.json out/kit out/open-door` for the reference cast. Substitute your manifest, kit root and a new output directory as needed.
4. Hand off the complete `browser-fighter/1` directory to Story Director. Verify both sides of each fighter, base and powered signatures and the full matchup matrix in the browser workflow. Report the tested runtime. Native engine and browser results are separate.
5. Keep source artwork, generated data, videos and executable downloads out of source commits. Share a local build or archive unless the user chooses a destination.

## Start a new fighter

When the user asks to create a fighter from an idea or illustration, start with the [fighter image prompt](docs/artwork/fighter-prompt.txt). Add their character description and adapt the stance to their fighting style. Pass any supplied artwork to the image system as a reference. For an external system, give the user the complete prompt to paste. If the user only wants advice or a prompt, stop there.

Review one full-body guard before planning motion. Preserve a usable drawing. Check the silhouette at game size, the line under both feet, the face and the space between hands and torso. A straight lead arm and a dropped rear hand may work as a strike or casting pose. Keep that image for the move and use a bent lead elbow and a raised rear hand for a conventional guard. Follow the user's chosen stance and review checkpoints.

Treat a generated PNG as a pose reference even if it has transparency. Check the actual alpha channel before cutting parts. Plan separate layers for moving cloth, hair and other accessories. Follow the PNG steps below to supply the hidden joint overlap, part files and placement data. A prompt alone cannot supply the rig.

## Before rendering, identify the artwork

For layered artwork, show the [PNG guide](https://open-fighter-labs.github.io/character-engine/#artwork) or the local [cutouts](examples/renzo/layers/) alongside the [assembled guard](docs/artwork/guard.png). Explain which input the user has and what it can do before starting a long render.

| Input | Next step |
| --- | --- |
| One illustration, a character sheet, or a transparent full-body PNG | Keep it as the pose reference. A single layer moves as one piece. For independent motion, obtain or prepare separate parts in an image editor. The importer cannot recover hidden artwork. |
| Separate PNGs plus placement data | Prepare or check `character.json`, then run `rig`. |
| Existing trusted, script-free `.obone` with embedded PNGs | Review the setup pose or selected clip directly with `render`. |
| Bennu, Kaia, Anvil, Lotus or Sable using Renzo’s artwork workflow | Start with the [layered examples](examples/GUARDS.md). Run `npm run guards -- bennu` with the requested name. Inspect `out/guards/bennu/0000.png` and `rig.json`. Stop for pose review before authoring motion. |
| A bundled 3D fighter with a GLB, character config and bone keyframes | Use the Three.js workflow below. The model supplies the geometry. Skip PNG preparation. |
| A Three-Fighter `frames.json` and rendered frames | Use the playable import instructions below. These are already rendered poses. |

For website updates to the five illustrated guards, run `npm run guards:publish-assets`, inspect the default Illustrated roster and verify the PNGs and rig downloads under `docs/guards/`. Keep the earlier model animations under 3D originals. See [website instructions](examples/GUARDS.md#update-the-website).

### Render a Three.js example

Start with the [six editable examples](examples/three/) and [3D originals in the Move Lab](https://open-fighter-labs.github.io/character-engine/?view=3d#roster). Choose one of `bennu kaia anvil lotus sable renzo`. The 3D Renzo example is separate from the Sol and Tide PNG rig. Run `npm run three:render -- bennu` with local Chromium. Review `out/three/bennu/frames/0_0.png`, then the attack contact and recovery. Check the feet, ink and silhouette before proceeding to other fighters. Use `npm run three:pack -- bennu` and inspect `out/three/bennu/report.json` for buttons and placeholder IDs.

For the full roster use `npm run three`. Follow the [keyboard and CPU checks](examples/three/#in-engine-checks) for the nine attacks. Call out the 82 idle placeholders per fighter. Rebuild the site assets with `npm run three:publish-assets` only after rendering and packing all six.

### Prepare the PNGs

1. Start with one full-body guard in a consistent view, with both feet and the entire silhouette inside the artboard. Keep the approved composite separately for comparison. Leave room for hair, cloth and the planned reach of attacks.
2. Export **one independently moving part per transparent PNG**. A punching arm usually needs upper arm, forearm and fist. Split left and right sides. Separate the head, torso, legs, feet and any moving accessories as needed. Eyes or clothing can stay attached when they move with their parent. Renzo uses 24 layers. Choose a count that fits the intended motion.
3. Draw a little of each part behind its neighbor at shoulders, elbows, wrists, hips and knees. Flex the joint to look for openings. Inspect on light and dark backgrounds. Leave unused pixels transparent and keep backdrops, ground shadows, labels, guides, other poses and effects out of the files. Preserve the original artwork.
4. Use one export scale for every part. Crop to each part and retain the crop's top-left position on the original canvas. Preserve any transparent margin in the coordinates. Save actual `.png` files under the manifest directory. No indexed palette is needed at this stage.

### Check the manifest and one pose

Use [Renzo's manifest](examples/renzo/character.json) as a working example. Supply a character name and positive integer `width`, `height` and `density`. List layers **back to front**. Give each a unique `id` starting with a letter and using letters, digits, underscores or hyphens, a unique descriptive `name`, a relative `file` and numeric `x`, `y`. Optional `parents` maps child IDs to parent IDs.

For folded guards with ambiguous overlaps, specify `bone` as [jointX, jointY, tipX, tipY] in artboard units on every layer. This selects forward kinematics with authored joints. Omit this field throughout for automatic joint placement and leg IK. [See joint placement](examples/GUARDS.md#joint-placement).

Measure from the artboard's top left, positive right and down. Divide source pixel coordinates and sizes by `density` once. Renzo's 1608 × 1568 source at density 4 gives a 402 × 392 artboard. His head crop is 360 × 300 pixels starting at (768, 296), so `head.png` occupies 90 × 75 units at (192, 74). At density 1 the source pixels and artboard units match. Render `--scale` controls output resolution separately.

From the project root with Node.js 24 and Chromium, run the example below or substitute the user's manifest. Run `npm ci` on a fresh checkout and `npm test` when changing the pipeline.

```sh
npm run engine -- rig examples/renzo/character.json --out out/my-rig
npm run engine -- render out/my-rig/guard.obone --frame 0 --out out/guard
```

- Inspect `out/my-rig/rig.json` for warnings and check inferred attachments. Explain missing layers, alignment errors or unsuitable source art specifically. Correct placements and parent rules before continuing.
- Compare `out/guard/0000.png` with the approved pose at the same size. Check transparency, complete edges, feet, joint overlap and draw order. For requested reviews, pause here for feedback. A correct guard establishes the setup pose. Independent motion needs a compatible authored clip.
- Check motion at contact and recovery for joint continuity, planted feet, silhouette and loop seams before rendering a full sequence. Keep generated work in `out/`. Distinguish package validation from an in-game test.

## Reviewing the rooftop round

Run `npm run combo` for the solo sequence or `npm run fight` for the full mirror match. Use `npm run fight:video` after a full build to revise the choreography without repeating the WebGL captures. Review both guard and hit frames, the clearance of the low shot, the projectile clash, the knockout landing and the winner pose. Check the encoded duration against the output clock in `out/fight/timeline.json`. Test the playable fighters separately. Use `npm run ikemen`, or `npm run ikemen:pack` when both pose banks exist. Run the private-display match check documented in README.md and inspect the actual round before reporting gameplay results. Keep the trace probes out of published packs.

## Reviewing a playable character

Review each new animation at contact and recovery before packaging it. Check foot placement and air motion at game scale. Inspect the rig-derived attack and body boxes in the move lab. For an existing Three-Fighter render use `npm run engine -- mugen path/to/frames.json --id fighter_name`. Report the placeholder actions explicitly. Run the Linux input and CPU round tests separately. Record the exact tested engine and distinguish native MUGEN and Fighter Factory checks from Ikemen GO results.
