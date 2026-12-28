# Renzo PNG starter

Open `guard.png` for the assembled reference. Open `layers/head.png` to see one separate part with a transparent background. The guard is a preview and stays out of the layer list.

## Need a guard drawing?

Paste the included `fighter-prompt.txt` into your image tool and add a character description or attach a reference. Check that both hands and feet are easy to see and the stance looks ready to move. Save the result as a reference. Even a transparent full-body PNG still needs to be separated into parts for independent movement.

## Make your own set

1. Keep a full-body guard as your reference. Draw each part that needs independent motion on its own layer. For a punch, separate the upper arm, forearm and fist. Extend the shapes behind each other so bends reveal no holes.
2. Export each part at the same scale. Keep only that part and transparent space around it. A checkerboard in the editor represents transparency. A checkerboard painted into the PNG will show up in the game.
3. Record each crop's top-left corner on the original canvas before trimming. Match the order in `character.json` from back to front. Use unique layer IDs and descriptive names, including left and right. Update or remove parent rules for renamed parts.
4. Use density 1 for pixel coordinates. Renzo uses density 4, so divide source coordinates by 4. The head starts at source pixel (768, 296) and goes at (192, 74). The 360 × 300 pixel file covers 90 × 75 units on the 402 × 392 artboard.
5. Check the first pose for clipping, incorrect overlaps, floating feet and solid backgrounds. A single flattened PNG cannot supply joint movement. Use a compatible OpenBone animation after the pose is correct.

## Render the example

Install Node.js 24 and Chrome or Chromium. Clone [Character Engine](https://github.com/open-fighter-labs/character-engine), open its root and extract this ZIP there. You should have `renzo-starter/character.json` and the adjacent `layers/` folder. Run the following commands from the repository root.

```sh
npm ci
npm run engine -- rig renzo-starter/character.json --out out/my-rig
npm run engine -- render out/my-rig/guard.obone --frame 0 --scale 2 --out out/guard
```

Compare `out/guard/0000.png` with `renzo-starter/guard.png`. Review `out/my-rig/rig.json` before animating. Renzo's deltoid has an explicit parent because OpenBone guesses that layer from its shape.
