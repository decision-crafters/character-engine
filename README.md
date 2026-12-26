# Character Engine

Create an editable OpenBone rig from layered PNG artwork, check a motion against its key poses, and render transparent frames with Three.js. [Open the interactive move lab](https://decision-crafters.github.io/character-engine/#lab). The first example builds Renzo’s lead jab from 24 layers. The same sequence feeds an AnimSpec sprite sheet and an optional Three-Fighter export.

[![Sol and Tide meet in a rooftop fight at sunset](docs/rooftop.jpg)](https://raw.githubusercontent.com/decision-crafters/character-engine/main/docs/rooftop.mp4)

[Watch the full round](https://raw.githubusercontent.com/decision-crafters/character-engine/main/docs/rooftop.mp4) · [Fight choreography](examples/renzo/fight/round.mjs) · [Render on GitHub](https://github.com/decision-crafters/character-engine/actions/workflows/character.yml)

## Play Sol vs. Tide in Ikemen GO

[Download the two playable fighters](https://raw.githubusercontent.com/decision-crafters/character-engine/main/docs/renzo-ikemen.zip) · [Controls and installation](examples/renzo/ikemen/PLAY.md)

The fighters use the rooftop artwork and motion clips. Ikemen GO handles movement, damage, blocking, projectiles and win conditions during play. The default package includes two separately selectable fighters, each with three normals, three specials and computer controls. The packs include impact and guard sounds. The stage and common effects come from the game. [Watch the Quick VS recording](docs/quick-vs.mp4).

### Rebuild and test

After the local setup below, build both fighters with Node.js 24 and Chromium.

```sh
npm run ikemen
```

The command renders the combo, reactions and a separate OpenBone clip for forward and backward steps, crouching guard and an opening bow. It writes both fighters to `out/ikemen/chars/`. If you already ran `npm run fight`, run `npm run ikemen:pack` to reuse the combo and reactions. The [reusable MUGEN exporter](src/exporters/mugen/) also accepts existing Three-Fighter output via `npm run engine -- mugen ../render/frames.json --id my_fighter`.

The Linux match check needs a full Ikemen GO installation with `Ikemen_GO_Linux`, its screenpack, stage0, Python 3, libXtst, Xvfb and xauth. Run this from the Character Engine root on a private display.

```sh
SDL_AUDIODRIVER=dummy LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x800x24" python3 examples/renzo/ikemen/smoke.py ../ikemen-install
SDL_AUDIODRIVER=dummy LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x800x24" python3 examples/renzo/ikemen/round.py ../ikemen-install
```

The input check copies the game assets and adds a read-only state probe to temporary fighter copies. It sends the default keyboard inputs, checks all twelve attacks for damage and recovery, tests jab → cross → dash and verifies the transition from knockout to victory. On the [Decision Crafters fork](https://github.com/decision-crafters/Ikemen-GO/commit/9097056ff36da9019ab7820e0e19892372ca1078), the victory pose appeared about two seconds after knockout. See `out/ikemen/checks.json` and `out/ikemen/smoke.log`. The downloadable packs omit the probes. The second command runs a clean CPU match, verifies the winner and writes the game log and results under `out/ikemen/`. Use `--p2 my_fighter` for a different opponent. Collision boxes follow sampled mesh landmarks with hand-tuned padding. Some actions still share poses. Balance, roster menus, native MUGEN 1.1 and Fighter Factory need further testing.

### GitHub Pages

The [site](https://decision-crafters.github.io/character-engine/) serves `docs/` from main. After testing both packs, run `npm run ikemen:publish-assets` with Python 3 to rebuild the ZIP, fighter art and the move lab from the exported AIR and SFF. It only writes local files. Review the changes before committing. Match videos and posters are maintained separately. To preview locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`.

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

Start with transparent PNG layers at a common pixel density. Copy [the example manifest](examples/renzo/character.json) and replace its layer entries. Each layer needs a unique id, a human-readable name, a relative PNG path, and its top-left x and y in artboard units. Order layers from back to front. A density of 4 means four source pixels per artboard unit. The origin for layer placement is the top left.

```sh
npm run engine -- rig examples/renzo/character.json --out out/my-rig
npm run engine -- render out/my-rig/guard.obone --out out/guard
```

OpenBone infers joints from names and transparency masks. Inspect `rig.json` and the guard image. Use `parents` to specify which part moves with another, for example `"headband": "head"`. Check the silhouette and attachment order after each edit. Animate the exported rig in OpenBone or bring a prepared clip.

```sh
npm run engine -- render out/renzo/jab.obone --clip "Lead jab" --frame 30 --out out/contact
npm run engine -- render out/renzo/jab.obone --clip "Lead jab" --out out/anim
npm run engine -- pack out/anim --id jab --out out/pack
```

The renderer accepts trusted script-free OpenBone JSON files with embedded PNG textures. Frame numbers start at zero. Use separate output folders for different clips. The packer uses the indices in `sequence.json`, resamples supersampled frames to the artboard and writes an `animspec-pack/1` folder. The sheet must fit within 8192 × 8192 pixels. This is an asset handoff to AnimSpec.

## Original guard and jab export

After `npm run demo`, use a trusted local checkout of [Three-Fighter](https://github.com/decision-crafters/three-fighter) with its npm dependencies installed.

```sh
npm run fighter -- ../three-fighter
```

This invokes code from the specified checkout. It verifies frame zero against a second capture, builds indexed sprites, derives approximate collision boxes from the animated parts and calls Three-Fighter’s packer and checker. Inspect `out/fighter/check_report.json` and `out/chars/renzo/`. The sample contains a guard and a jab, with attack boxes on ticks 28–35. Missing common actions reuse the guard. Game balance and collision timing still require in-engine review.

## What is reusable

- [TypeScript tools](src/) implement layer import, parent overrides, headless rendering and asset packing. One WebGL session serves the entire sequence.
- [Renzo](examples/renzo/) supplies the prepared art, joint placements, elbow and wrap deformation, choreography, staging and game conventions. The example checks 181 instants for mesh flips, overlap, foot drift and agreement with the approved poses.
- [Tests](tests/engine.test.ts) cover a second small drawing, binding rules, invalid inputs, frame bounds and AnimSpec validation.

This first version requires prepared layers and authored moves. Automatic separation of a flat illustration and motion transfer between different body types remain open problems. Renzo is a fixed-view 2D rig. The rooftop appears only in the video and GIF.
