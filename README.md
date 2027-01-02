# Character Engine

Create an editable OpenBone rig from layered PNG artwork, check a motion against its key poses, and render transparent frames with Three.js. [Open the interactive move lab](https://open-fighter-labs.github.io/character-engine/#lab). The first example builds Renzo’s lead jab from 24 layers. The same sequence feeds an AnimSpec sprite sheet and an optional Three-Fighter export.

**Creating a fighter?** Copy the [fighter image prompt](docs/artwork/fighter-prompt.txt) into your image tool. Add a character description or attach a reference. Review one guard pose, then prepare the separate parts below.

**Fixing a hand, foot or broken pose?** [Character Repair](skills/character-repair/SKILL.md) walks through GIMP layer edits, OpenBone joint checks and a side-by-side render. See [Tavi’s seven-layer repair](skills/character-repair/tavi.md) or run `npm run repair -- --help`.

**Building a boss?** [The Last Warden](src/mechanics/README.md#the-last-warden) adds a doorway step, a bell wave and a time stop to a Vesper variant, including 72 additional PNGs.

**Mixing fighting styles?** [Build Arin and Vesper together](src/mechanics/README.md#mix-two-styles) for IKEMEN GO. Charge a temporary form with Arin or spend a bar on a confirmed launcher with Vesper.

**Planning a transformation?** [Try Vesper’s Patina Break](src/mechanics/README.md) with an optional Story Director plan. Compare a normal shoulder check with a five-hit air combo in IKEMEN GO.

**Adding a voice?** [Try Fighter Audio](src/audio/README.md) with Arin Vale. Map WAV files to attacks, blocks, power-ups and victory lines, then review the new fighter in IKEMEN GO.

**Starting with a PNG?** [See the illustrated preparation guide](https://open-fighter-labs.github.io/character-engine/#artwork) or [download Renzo’s 24 transparent layers and manifest](https://raw.githubusercontent.com/open-fighter-labs/character-engine/main/docs/artwork/renzo-starter.zip). Each part that moves independently needs its own layer.

[![Sol and Tide meet in a rooftop fight at sunset](docs/rooftop.jpg)](https://raw.githubusercontent.com/open-fighter-labs/character-engine/main/docs/rooftop.mp4)

[Watch the full round](https://raw.githubusercontent.com/open-fighter-labs/character-engine/main/docs/rooftop.mp4) · [Fight choreography](examples/renzo/fight/round.mjs) · [Render on GitHub](https://github.com/open-fighter-labs/character-engine/actions/workflows/character.yml)

## Review strength and skills with Fighter Lab

[Set a strength target before the first fight](fighter_lab/README.md#choose-a-story-target). Lumi’s story suggests 4–6 wins against Kung Fu Man. Compare that range with the ten-round record, then check whether Jump Cut actually punishes an attack.

[Open the Fighter Lab guide](fighter_lab/README.md) to compare ten fights with the fighter’s story, inspect specific rounds and invite an AI opinion. The creator chooses whether to keep, adjust or retest. [Arin’s story card](examples/the-open-door/arin.story.json) shows how a champion can struggle to accept help while remaining a strong boxer.

## Benchmark one fighter

**Start every new fighter against stock Kung Fu Man.** After solo review and a static FightCheck scan, check the throw, guard and recovery. Run one level-8 CPU round (`smoke`), then ten separate rounds (`run`) before roster tests. Keep any explicitly requested early matchup separate as a visual preview. See the [testing order](SKILL.md#first-opponent-for-every-new-fighter).

[Run the Kung Fu Man benchmark](benchmark/README.md) to test ten CPU level-8 fights with five starts on each side. Save combo and power-up preferences per fighter, review observed behavior, and hand the evidence to Story Director. [Arin’s profile](examples/the-open-door/arin.profile.json) is one example.

## Check a MUGEN fighter

[Open Throw Check on GitHub Pages](https://open-fighter-labs.github.io/character-engine/throw-check.html) or download [the standalone HTML file](docs/throw-check.html) and open it in a browser. Choose an extracted SFF v2 file to check the 63 required sprite IDs and the 11 used by Kung Fu Man’s throw. Files stay on your device. Review anchors and poses in game even when all IDs are present.

**[Prepare a playable fighter](benchmark/README.md#checked-export)** with `npm run fighter:prepare` for an existing kit or the [MUGEN exporter](src/exporters/mugen/) for indexed art. The default disk export checks reaction coverage, runs strict FightCheck and tests two live Kung Fu Man throws before writing the playable folder. Use the fighter’s own reviewed poses and anchors for release. Indexed approximations remain drafts.

## Export fighters for a browser game

[The Open Door](examples/the-open-door/) shows how to convert a reviewed local six-fighter Ikemen kit into a browser pack for Story Director. Run `npm run browser:pack -- examples/the-open-door/pack.json out/kit out/open-door` after setup. The repository includes the example configuration and tests. Supply your own local kit.

## Review five layered OpenBone guards

[Inspect the illustrated roster](https://open-fighter-labs.github.io/character-engine/#roster) in the Move Lab. Select **Show skeleton** to see the joints or download a transparent PNG and an editable rig.

Run `npm run guards` to build Bennu, Kaia, Anvil, Lotus and Sable from their own illustrated PNG layers. Use `npm run guards -- kaia` for one fighter. These are setup poses for review. [Compare the original models with the new guards and inspect the rigs](examples/GUARDS.md).

## Try the six Three.js fighters

[Browse the 3D originals](https://open-fighter-labs.github.io/character-engine/?view=3d#roster) · [Watch the matches](docs/three/matches.mp4) · [Download the Ikemen GO pack](docs/three/three-fighters.zip)

Bennu, Kaia, Anvil, Lotus, Sable and Renzo 3D use an included skinned model and editable bone keyframes. Run `npm run three` after setup to render and pack all six. These examples cover idle, walk and nine attacks across the roster. Each fighter uses idle for 82 other common actions. [See setup, controls, source and tests](examples/three/).

## Play Sol vs. Tide in Ikemen GO

[Download the two playable fighters](https://raw.githubusercontent.com/open-fighter-labs/character-engine/main/docs/renzo-ikemen.zip) · [Controls and installation](examples/renzo/ikemen/PLAY.md)

The fighters use the rooftop artwork and motion clips. Ikemen GO handles movement, damage, blocking, projectiles and win conditions during play. The default package includes two separately selectable fighters, each with three normals, three specials and computer controls. The packs include impact and guard sounds. The stage and common effects come from the game. [Watch the Quick VS recording](docs/quick-vs.mp4).

### Rebuild and test

Complete the local setup and [checked export prerequisites](benchmark/README.md#checked-export) first. Set `IKEMEN_GAME` and use fresh output folders when rebuilding with Node.js 24 and Chromium.

```sh
npm run ikemen
```

The command renders the combo, reactions and a separate OpenBone clip for forward and backward steps, crouching guard and an opening bow. It writes both fighters to `out/ikemen/chars/`. If you already ran `npm run fight`, run `npm run ikemen:pack` to reuse the combo and reactions. The [reusable MUGEN exporter](src/exporters/mugen/) also accepts existing Three-Fighter output via `npm run engine -- mugen ../render/frames.json --id my_fighter`.

The Linux match check needs a full Ikemen GO installation with `Ikemen_GO_Linux`, its screenpack, stage0, Python 3, libXtst, Xvfb and xauth. Run this from the Character Engine root on a private display.

```sh
SDL_AUDIODRIVER=dummy LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x800x24" python3 examples/renzo/ikemen/round.py ../ikemen-install
SDL_AUDIODRIVER=dummy LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x800x24" python3 examples/renzo/ikemen/round.py ../ikemen-install --p1 renzo_tide
# Later, to exercise both custom movesets together
SDL_AUDIODRIVER=dummy LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x800x24" python3 examples/renzo/ikemen/smoke.py ../ikemen-install --renzo-pair
```

The first two commands each run one CPU preview against the installation’s stock KFM and save logs in `out/ikemen/`. Use an explicit `--p2 my_fighter` for an exported opponent in a visual preview. Use the shared benchmark for verified evidence.

The last command is a scripted Sol/Tide regression. The input check copies the game assets and adds a read-only state probe to temporary fighter copies. It sends the default keyboard inputs, checks all twelve attacks for damage and recovery, tests jab → cross → dash and verifies the transition from knockout to victory. On the [Open Fighter Labs fork](https://github.com/open-fighter-labs/Ikemen-GO/commit/9097056ff36da9019ab7820e0e19892372ca1078), the victory pose appeared about two seconds after knockout. See `out/ikemen/checks.json` and `out/ikemen/smoke.log`. The downloadable packs omit the probes. Collision boxes follow sampled mesh landmarks with hand-tuned padding. Some actions still share poses. Balance, roster menus, native MUGEN 1.1 and Fighter Factory need further testing.

### GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) publishes `docs/` from main to the [site](https://open-fighter-labs.github.io/character-engine/). After testing both packs, run `npm run ikemen:publish-assets` with Python 3 to rebuild the ZIP, fighter art and the move lab from the exported AIR and SFF. It only writes local files. Review the changes before committing. Regenerate the art guide and starter archive with `npm run artwork:starter` after changing the source layers. Match videos and posters are maintained separately. To preview locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`.

## Try it

On GitHub, open **Actions → Character review → Run workflow**. The default run produces a contact frame and the editable rigs. Select **Render the full rooftop fight** for the 1080p round or **Render the full jab** for the jab videos, GIF and AnimSpec pack. Download the **renzo-review** artifact from the completed run.

For local use, install Node.js 24, Chromium or Chrome, and FFmpeg with libx264. Point `CHROMIUM` at the browser executable if it is outside the standard Linux paths. Alternatively run `npx --no-install playwright-core install chromium` after installing the packages.

```sh
npm ci
npm test
npm run preview
```

Inspect `out/contact/0030.png` before generating the full sequence. To render the full demo, run `npm run demo`. Both commands regenerate and check the rig first. Output lives under `out/` and can be regenerated.

| File | Contents |
| --- | --- |
| `renzo/guard.obone`, `renzo/contact.obone` | Editable poses |
| `renzo/jab.obone` | 90-frame OpenBone animation, 60 fps |
| `renzo/checks.json` | AutoRig warnings, pose errors, arm overlap and foot drift |
| `sequence/` | Transparent PNGs and a frame manifest |
| `jab.mp4`, `slow.mp4`, `jab.gif` | Four real-time loops, one quarter-speed pass and an animated preview |
| `animspec/` | AnimSpec character pack with a 9 × 10 sheet |

## Sol vs. Tide

Run `npm run fight` after setup. Sol and Tide use the same Renzo rig with different palettes. OpenBone and Three.js generate their poses. The compositor places both fighters on the rooftop and adds shadows, sparks, projectiles, health bars and original sound effects. The result is a choreographed mirror match. The attacks and damage are scripted for this video. For the playable version use the Ikemen GO packages above.

| Fighter | Special moves |
| --- | --- |
| Sol | Blaze Step closes the gap, Sun Flare contests a projectile and Solar Rise launches the opponent. |
| Tide | Tide Shot travels across the stage, Flash Step counters at close range and Riptide drives upward. |

The 22.55-second round includes a parry, a jump over a low shot, a projectile clash and a knockout. The full render produces these files.

| Output under `out/` | Contents |
| --- | --- |
| `fight/rooftop.mp4` | 1,353 frames at 1920 × 1080, 60 fps, with 48 kHz audio |
| `fight/contact.png` | Launcher contact frame |
| `fight/timeline.json` | Simulation ticks, output frames, impacts, specials and final health |
| `combo/renzo.obone`, `fight/reactions.obone` | Editable attack and reaction poses in two separate clips |

For timing edits, change [round.mjs](examples/renzo/fight/round.mjs) and run `npm run fight:video` to reuse the existing pose frames. Run the full build again after changing rigging, pose animation or artwork. The reaction clip holds separate ranges for recoil (0–32), charge (33–64), jump (65–100), fall (101–150) and victory (151–180). The compositor samples those ranges independently.

## Renzo’s full combo

Run `npm run combo` locally after setup. This builds a separate 5.4-second OpenBone clip, samples its geometry at 120 Hz, then renders 324 frames at 60 fps. The first jab retains the approved contact pose after a 56-pixel step forward.

| Frame | Motion |
| --- | --- |
| 0–58 | Settle, step in and jab |
| 59–88 | Rear cross and recoil |
| 89–134 | High cover and slip |
| 135–174 | Step to the body jab |
| 175–222 | Load and launch the rising uppercut |
| 223–323 | Land, step back and return to guard |

Open `out/combo/renzo-combo.mp4` at full speed or `out/combo/renzo-slow.mp4` at one-third speed. The GIF loops. The editable `renzo.obone` and transparent PNGs under `frames/` omit the rooftop, shadows, dust and streaks. The last pose in `motion.json` is the extra loop boundary for validation. The sequence is a solo animation for review and does not modify the jab demo or the Three-Fighter export.

### Original jab study

![Renzo throwing a left jab and returning to guard on a rooftop](docs/renzo.gif)

## Bring your own artwork

**Keep one full-body pose as a reference.** A transparent PNG containing the entire fighter still moves as one piece. Split the parts that need to bend or swing in your drawing app. Character Engine uses the parts you supply.

| Head | Forearm | Fist | Boot | Assembled reference |
| --- | --- | --- | --- | --- |
| <img src="docs/artwork/head.png" alt="Head layer" width="85"> | <img src="docs/artwork/wrapRight.png" alt="Forearm layer" width="85"> | <img src="docs/artwork/fistRight.png" alt="Fist layer" width="85"> | <img src="docs/artwork/bootRight.png" alt="Boot layer" width="85"> | <img src="docs/artwork/guard.png" alt="Renzo in guard" width="160"> |

1. **Separate the parts.** Use one transparent PNG per moving part, such as the upper arm, forearm and fist. Draw past the joints to prevent gaps. Keep the face together unless its features need separate motion. Leave out backgrounds, shadows on the ground, labels, effects and other poses.
2. **Keep one scale.** Record the upper-left corner of each cropped layer in the original drawing. With density 1, coordinates are pixels. With density 4, divide coordinates and dimensions by four. Renzo’s head starts at pixel (768, 296) and spans 360 × 300 pixels, so it sits at (192, 74) and covers 90 × 75 artboard units. The engine calculates the size from the PNG.
3. **List layers back to front** in [character.json](examples/renzo/character.json). Each needs a unique ID and name, a local PNG path and numeric `x` and `y`. Positive X goes right and positive Y goes down. Use descriptive left and right names. Renzo uses 24 parts. Your design can use more or fewer.
4. **Check one pose first.** With [local setup](#try-it) complete, run the commands below from the project root. The `rig` command reads the manifest. The `render` command takes the resulting OpenBone file. To try the [starter ZIP](docs/artwork/renzo-starter.zip), extract it at the repository root and replace `examples/renzo` with `renzo-starter`.

```sh
npm run engine -- rig examples/renzo/character.json --out out/my-rig
npm run engine -- render out/my-rig/guard.obone --frame 0 --scale 2 --out out/guard
```

Compare `out/guard/0000.png` to [the reference guard](docs/artwork/guard.png) at the same size. Look for clipped hair, missing feet, gaps at joints and accidental opaque rectangles. The render scale sets the output resolution independently of the input density.

OpenBone infers joints from names and transparency masks. Inspect `rig.json` and the guard image. Use `parents` to specify which part moves with another, for example `"headband": "head"`. Check the silhouette and attachment order after each edit. Animate the exported rig in OpenBone or bring a prepared clip.

```sh
npm run engine -- render out/renzo/jab.obone --clip "Lead jab" --frame 30 --out out/contact
npm run engine -- render out/renzo/jab.obone --clip "Lead jab" --out out/anim
npm run engine -- pack out/anim --id jab --out out/pack
```

The renderer accepts trusted script-free OpenBone JSON files with embedded PNG textures. Frame numbers start at zero. Use separate output folders for different clips. The packer uses the indices in `sequence.json`, resamples supersampled frames to the artboard and writes an `animspec-pack/1` folder. The sheet must fit within 8192 × 8192 pixels. This is an asset handoff to AnimSpec.

## Original guard and jab export

After `npm run demo`, use a trusted local checkout of [Three-Fighter](https://github.com/open-fighter-labs/three-fighter) with its npm dependencies installed.

```sh
npm run fighter -- ../three-fighter
```

This invokes code from the specified checkout. It verifies frame zero against a second capture, builds indexed sprites, derives approximate collision boxes from the animated parts and calls Three-Fighter’s packer and checker. Inspect `out/fighter/check_report.json` and `out/chars/renzo/`. The sample contains a guard and a jab, with attack boxes on ticks 28–35. Missing common actions reuse the guard. Game balance and collision timing still require in-engine review.

## What is reusable

- [TypeScript tools](src/) implement layer import, parent overrides, headless rendering and asset packing. One WebGL session serves the entire sequence.
- [Renzo](examples/renzo/) supplies the prepared art, joint placements, elbow and wrap deformation, choreography, staging and game conventions. The example checks 181 instants for mesh flips, overlap, foot drift and agreement with the approved poses.
- [Tests](tests/engine.test.ts) cover a second small drawing, binding rules, invalid inputs, frame bounds and AnimSpec validation.

This first version requires prepared layers and authored moves. Automatic separation of a flat illustration and motion transfer between different body types remain open problems. Renzo is a fixed-view 2D rig. The rooftop appears only in the video and GIF.

## License

The source code and documentation are available under the [MIT License](LICENSE). When redistributing adapted code, keep the [MUGEN exporter notice](src/exporters/mugen/NOTICE.txt) and the [Three-Fighter license](examples/three/LICENSE) with the relevant files.

The [guard artwork](examples/GUARDS.md#artwork) has its own source attribution. The [Quaternius Animated Human model](examples/three/assets/LICENSE-Quaternius-Animated-Human.txt) is CC0. The software license grants no additional rights to character artwork, recordings, or bundled media. Check the terms for each asset before redistributing it.
