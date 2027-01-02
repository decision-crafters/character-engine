---
name: character-engine
description: Create an original fighter from a brief or reference image, guide the first guard drawing, render the included Three.js fighters, prepare transparent PNG cutouts, check artwork before rendering, diagnose and repair malformed fighter layers and joint alignment, build and review OpenBone rigs with weight transfer, render individual poses and animated sprite sequences, and export AnimSpec packs or playable fighting game characters, including mixed fighting styles, required reaction sprites, strict FightCheck scans, automated Kung Fu Man throws, IKEMEN GO playtests, per-fighter Kung Fu Man benchmarks, story-driven strength targets and Fighter Lab balance reviews and browser packs for Story Director.
---

# Character Engine

Use a checkout with Node.js 24 and run commands from its root. Read README.md for file formats and tool requirements. Use only trusted local artwork and scripts.

## Repair a fighter

For a detached wrist, stretched limb, damaged sprite or misaligned export, follow [Character Repair](skills/character-repair/SKILL.md). Identify whether the defect begins in the artwork, rig, render or game. Keep the original intact, edit only the affected layers or controls and show matching frames before applying a change across clips.

## First opponent for every new fighter

Default to **stock Kung Fu Man (`kfm`) first** for IKEMEN GO gameplay, including new bosses, variants and roster members. Test one fighter at a time. Solo artwork and motion review can come first.

1. Use the [checked export](benchmark/README.md#checked-export) for **each** fighter and each changed build, including audio, boss and mechanics variants. Use a fresh output directory outside the game. Supply the fighter’s own pose art and anchors. Never substitute another fighter’s pixels. A missing tool, missing art, a warning or a failed drill stops the export. Fix the cause and repeat.
2. Require a strict FightCheck pass, 63/63 reaction IDs and 11/11 throw IDs, then both live throws with KFM as P1. Check the report and watch the recordings for grip alignment, limbs, release, camera cropping and recovery. Inspect guard separately. Keep the scan, inputs and logs with the exact tested build.
3. Run one clean CPU round with the challenger as P1 against Kung Fu Man. Use level 8 on both sides, Training Room and 99 seconds. Review it separately.
4. Run ten fresh level-8 rounds with five starts per side. Keep losses and draws. No minimum wins. Review missing observations and warnings before moving to roster matchups. Certification is optional.

If the creator explicitly requests another opponent for an early visual review, label it **preview only**. Leave untested checks pending. If stock KFM or IKEMEN GO is unavailable, report the gap without substituting another fighter. Keep KFM out of exported packs and story casts. Browser matches cannot satisfy desktop checks.

## Optional combat mechanics

Use [the mechanics guide](src/mechanics/README.md). Keep base kits unchanged and apply voice packs first. For mixed fighting styles, use Story Director’s reviewed `combat-mechanics/1` plan and `npm run mechanics:pack -- PLAN.json KIT_ROOT --roster --out NEW_FOLDER`. Verify the style and adapter for every selected fighter. Arin can use powerhouse. Vesper can use crossover or patina. Other combinations remain proposals.

After the individual KFM checks, test both sides in an isolated roster match. Try charge release, interruption, full meter, a normal attack and the powered rush. Check the launcher on hit, guard, miss and insufficient meter. For patina, also check the health threshold and round reset. Report FightCheck findings. Separate scripted demonstrations from CPU rounds, record the inputs and engine results, and stop for review before adding more fighters. Keep team mechanics and other runtimes separate.

## Gimmicks and boss frames

When a creator requests gimmicks, derive at least three distinct mechanics from the backstory unless the creator specifies another count. Read the Story Director plan and frame brief. For each mechanic automatically create four fighter poses and four separate transparent effect frames in each of anticipation, active motion and recovery. Use a consistent foot origin, retain the existing base moves, and give each move a recognizable warning and a counter. A recolor alone does not count as another ability.

Follow [the Last Warden reference](src/mechanics/README.md#the-last-warden) for the voiced Vesper variant. Validate the sprite groups, durations, attack boxes, collisions, cooldowns and guard response. Compare the generated PNG count with the brief and show a real IKEMEN GO replay. Label any reused poses, design-only abilities and untested controls. Keep rendered media outside Git.

## Fighter Audio

For character voices or custom effects, follow [Fighter Audio](src/audio/README.md). Use permitted recordings or generated WAVs. Bind movement and lines to state ticks and impacts to contact results. Keep the original kit and export into a fresh folder. Compare matched inputs with music off, check for interruptions and distinguish tested cues from unplayed ones. Review one fighter at a time. The current browser pack uses only hit and guard.

## Default MUGEN fighter workflow

For every new playable fighter, target MUGEN 1.1 and IKEMEN GO unless the user requests another target. Keep the character independent of a particular story or roster. Follow the [exporter guide](src/exporters/mugen/README.md) and preserve original files.

1. At rig setup, follow the [default weight transfer workflow](#weight-transfer-by-default). Mark the head center, waist, and ground between the feet. Track landmarks through motion and subtract each crop offset. Save the anchors in sprite pixels. Use a ground contact point for prone art and the projected standing baseline for airborne poses.
2. Author the 23 standard poses alongside guard, locomotion, defense, attacks, knockdown, recovery, intro and victory. Include standing high and low hits, crouching hits, falling, prone, vertical and forward throws. Review the silhouettes, joints and draw order before export. Keep both portraits and frame-level attack and hurt boxes.
3. For indexed art set `IKEMEN_GAME` to the trusted game path and use `npm run engine -- mugen frames.json --strict-reactions --record --out out/build/chars`. Use `--preview` only for an explicitly untested draft. Any placeholder action, reused pose or estimated anchor remains preview only.
4. For existing illustrated kits, keep the 23 reviewed PNGs and `reactions.json` beside the fighter in `<id>.reactions/`. Use `npm run fighter:prepare -- --game "$IKEMEN_GAME" --fighter path/to/medic --out out/build/chars --record` with the actual folder name. Use `--reactions FILE` for a separate manifest. Existing complete kits need no manifest. Keep originals intact.
5. Run `npm test` and `python3 -m unittest discover -s tests`. Review `out/build/chars.checks/<id>/preflight/report.json` and [Throw Check](docs/throw-check.html) on the final SFF. KFM’s 13 action elements use 11 distinct sprite IDs. Check both forward throws for damage, landing, getting up and a response to new movement input. A static scan or an AIR action alone cannot establish that the poses work. Keep generated fighters and recordings outside Git.
6. Provide the fighter, replay and compatibility report for review before moving to the next fighter when requested. Report native MUGEN 1.1 and Fighter Factory results separately. A sprite count, browser demo or IKEMEN GO run alone cannot establish universal compatibility.

## Benchmark every new playable fighter

1. Read the [shared benchmark](benchmark/README.md). Reuse or create one fighter-profile/1 per character. Preserve requested combo and power levels, a measurable hit target and the actual CNS state mappings. Treat settings as design intent. Never impose Arin’s targets on another fighter.
2. **Before the first fight**, read the current chapter, fighter profile and actual move logic. Write the story card and propose a win range with a reason and one observable style question. Use the [tier guide](fighter_lab/README.md#choose-a-story-target) and [Lumi example](examples/the-open-door/lumi.story.json). Treat the range as a proposal unless the creator supplied it. Preserve their overrides. If the story gives no basis, use `open` without a target. Never tune an emotional vulnerability into weaker stats by default.
3. Pass the same `--story <card.json>` to both commands. Use `benchmark smoke` for one round and `benchmark run` for ten more against stock Kung Fu Man. Each command reruns the strict scan and both controlled throws before CPU play. Use separate output directories. Use five fights per side and capture video for review. Run `benchmark verify` on each evidence directory. Keep all results, including losses and draws.
4. Review guard, recovery, specials, power-ups, combination length, warnings and camera behavior. Report missing observations separately from actual failures. Preserve the profile with the report and supply the evidence directory to Story Director. Keep qualification outside the story. At a requested checkpoint, stop for review before the next fighter.

## Review balance in Fighter Lab

1. Compare the ten scored wins with the recorded range. Report losses and draws, the two starting sides and whether the record is below, within or above the target. Label any range added to older evidence retrospective. Keep the original prediction intact. A different chapter can use a new card and series.
2. Follow [Fighter Lab](fighter_lab/README.md). Run `npm run fighter-lab -- <ten-round-directory> --story <card.json> --out <new-directory>`. Keep the smoke round separate. Add `--replays` when recordings are available. Keep benchmark evidence, technical warnings, optional certification and story outcomes independent.
3. As the AI reviewer, use `brief.json` and inspect the cited fights when available. Write a separate response using its template. Contrast specific rounds and cite moves, combo target, power, defense and differences between P1 and P2 where relevant. Describe missing evidence and propose a focused test. Answer the style question separately. Compare successful and failed attempts across wins and losses. Check guard or interruption with separate scripted inputs when necessary. Distinguish a move start from a hit and a hit from a complete combo. Recommend keeping the build, testing again, changing strength, refining a technique or revisiting the story. A mismatch calls for another sample before tuning. Never certify from a score or hide a defect behind story intent.
4. Render another review with `--advice <response.json>`. Ask the creator how the matchup should feel and which skill to protect or change. Leave the decision pending until the creator responds. Only import their own export with `--decision`. Never choose for them. Stop here at a requested review checkpoint.
5. For an unchanged retest, keep the original settings, target and fighter files. Run ten fresh matches into a new directory. Use [the comparison workflow](fighter_lab/README.md#compare-an-unchanged-fighter) with `--baseline <first-ten-directory>`. Verify both reports, check both sides, and cite the set and round. Compare each set to its own ten-fight target. Report the combined record separately. Never replace a loss or change a target after seeing the score.
6. Preserve the original build. If the creator requests a change, vary one thing, rerun the same checks on a copy and compare the evidence. Keep the story card specific to this fighter and chapter.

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

## Weight transfer by default

Apply this to every new attack and movement transition, including powered variants. For supplied animations, review the existing motion first and preserve approved drawings and timing. Adapt the stance to the character. A floating fighter can show recoil and a change of balance through the torso without a foot plant.

1. **Mark support.** Track the pelvis, both knees, ankles, heels and balls of the feet. Give the legs independent motion using bones or weighted meshes with enough overlap under the belt. For OpenBone, use leg IK when available or key the joints explicitly. Keep the export origin separate from the moving pelvis.
2. **Load and drive.** Mark the support foot and any planned steps. Bend the supporting knee and shift the pelvis before the strike. For a rear cross, push through the rear forefoot, lift the heel, turn the hips into the shoulder and let the lead knee catch the weight. Keep a jab smaller. Transfer weight to the standing leg before a kick and show compression at takeoff and landing.
3. **Recover and link.** Return to balance or load the next hit. Keep planted contacts still in stage coordinates after accounting for engine movement and camera scroll. Allow intentional steps, pivots, slides and knockback. Avoid moving the fighter twice through both root motion and game velocity.
4. **Review the result.** Scrub load, contact and recovery at game size on both sides. Check for drifting soles, locked hips under twisting shoulders, knee flips, stretched limbs, separated boots or gaps at the waist. Compare revisions with matched inputs, checking attack and hurt boxes, hit ticks, damage and meter. Explain any intended gameplay changes. Then watch the requested live matchup for interruptions and recovery. Record AI levels, results and any missing reactions separately from the scripted comparison.

Kestrel’s Slipstream is an example. The belt drops toward the back leg before the final cross. The back heel pivots as the front knee takes the load, then the heel settles on recovery. Reuse existing effects when revising body motion. Weight transfer does not require Sprite Forge.

## Choose animation tools per move

Follow the creator’s tool choices and the game’s art direction. Default to Character Engine, the approved art and effects, and OpenBone for new motion on layered fighters. Preserve supplied sprite timing or an existing 3D renderer. **Sprite Forge is optional and off by default.** A local installation alone is no reason to use it.

### Compare the options for this fighter

Before rendering, give a short recommendation tied to the fighter and move. Identify the visible problem, what the existing workflow can do, the specific benefit Forge could add, and its main drawback. Choose **skip**, **compare** or **use for a named task**. Skip when the existing work meets the brief. Respect an explicit opt-out without probing for tools. Keep the decision local to that move.

| Fighter or task | Existing approach | Possible benefit of Sprite Forge | Cost or risk |
|---|---|---|---|
| Kestrel’s Slipstream looks stiff | Adjust pelvis, knees and rear heel in OpenBone. Keep the approved gloves and effects. | Clip checks can help if the loop jumps. | Extra effects can hide the footwork. Clip checks cannot fix the pose. Skip Forge for this revision. |
| Kestrel’s Overdrive needs a clearer warning | Reuse the baked turbine rings and existing game sparks. | If the charge is hard to read, try one timed ring in her cyan palette. | Another bright layer could obscure the contact or Arin’s reaction. Compare only if the warning is unclear. |
| A new fighter needs a distinct silhouette, face or costume | Review one guard drawing at game scale. Revise the artwork or layers first. | A purpose-built SVG rig can support interchangeable parts for a game designed around vector art. | Rebuilding an illustrated fighter in SVG adds work and may clash with the roster. Preserve the game’s established style. |
| An artist supplies a sprite sequence | Preserve poses and timing. Check the common foot anchor. | For shared-canvas RGBA frames, clip previews can expose seams or timing issues without redrawing the fighter. | Preparing a manifest takes time. The clip builder does not realign frames or accept indexed PNGs. |

When the benefit is uncertain and a comparison fits the brief, test one short move before changing the full set. Show the baseline and candidate at game scale with the same pose, opponent, camera, input, timing and hitboxes. Change one visual element. Check whether the cue reads sooner, the silhouette stays clear and the style matches the roster. Keep the baseline if the difference is negligible. Label predicted benefits separately from observations. Report time savings only if measured.

### Optional Sprite Forge steps

1. Only for a selected task, check the trusted local [Agent Sprite Forge](https://github.com/0x0funky/agent-sprite-forge) scripts and dependencies. If unavailable, retain the existing workflow and mention the limitation. If the creator required Forge, report the missing tool before substituting. Do not install packages, upload art or call paid generators to decide.
2. Use `generate2dsprite` for master registration or `build_animation_clips.py` for clip checks as needed. With `codeart2d`, `fx_build.py` offers palette-limited pixel effects or smooth vector rendering for slashes, sparks, rings, flashes, dust and projectiles. These choices style the effect. Keep the master anchor and body scale, preserve the editable rig, time effects to the move’s 60 Hz ticks and verify any exported runtime. Distinguish reused assets from tools run this time.

### Check every move in game

Review wind-up, contact, interrupted states and recovery at game scale. Check both boots, the face, joint overlap, clipping, and whether the opponent is visible. Keep temporary effects out of hurt boxes. Verify the final SFF and AIR in the requested engine. For a power-up compare the same input at zero meter, at activation cost and while powered. Record actual hits, damage, meter changes and any untested branches. Pause at the requested review point.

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
- Follow [weight transfer by default](#weight-transfer-by-default) from wind-up through recovery. Check motion for joint continuity, planted feet, silhouette and loop seams before rendering a full sequence. Keep generated work in `out/`. Distinguish package validation from an in-game test.

## Reviewing the rooftop round

Run `npm run combo` for the solo sequence or `npm run fight` for the full mirror match. Use `npm run fight:video` after a full build to revise the choreography without repeating the WebGL captures. Review both guard and hit frames, the clearance of the low shot, the projectile clash, the knockout landing and the winner pose. Check the encoded duration against the output clock in `out/fight/timeline.json`. Test the playable fighters separately. Use `npm run ikemen`, or `npm run ikemen:pack` when both pose banks exist. Run the private-display match check documented in README.md and inspect the actual round before reporting gameplay results. Keep the trace probes out of published packs.

## Reviewing a playable character

Review each new animation at contact and recovery before packaging it. Check foot placement and air motion at game scale. Inspect the rig-derived attack and body boxes in the move lab. For an existing Three-Fighter render use `npm run engine -- mugen path/to/frames.json --id fighter_name --game "$IKEMEN_GAME" --strict-reactions --record`. Report the placeholder actions explicitly. Run the Linux input and CPU round tests separately. Record the exact tested engine and distinguish native MUGEN and Fighter Factory checks from Ikemen GO results.
