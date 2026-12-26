# Character Engine

Create an editable OpenBone rig from layered PNG artwork, check a motion against its key poses, and render transparent frames with Three.js. The first example builds Renzo’s lead jab from 24 layers. The same sequence feeds an AnimSpec sprite sheet and an optional Three-Fighter export.

![Renzo throwing a left jab and returning to guard on a rooftop](docs/renzo.gif)

## Try it

On GitHub, open **Actions → Character review → Run workflow**. The default run produces a contact frame and the editable rigs. Select **Render the full jab** for the videos, GIF and AnimSpec pack. Download the **renzo-review** artifact from the completed run.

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

## Three-Fighter integration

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
