# Five layered Character Engine guards

![The earlier model sprites above the new OpenBone guard renders for Bennu, Kaia, Anvil, Lotus and Sable](guard-review.png)

The bottom row uses the same layered PNG importer, OpenBone runtime and Three.js renderer as Renzo. Each folder has its own artwork, layer order, parent links and joint positions. The earlier mesh sprites in the top row are only comparison images. Both rows are fitted to the review board, so apparent heights here are independent of game scale.

| Fighter | Layers | Check in the first pose |
| --- | ---: | --- |
| [Bennu](bennu/character.json) | 20 | Wing silhouette, shoulder armor and lead fist |
| [Kaia](kaia/character.json) | 18 | Overlapping gloves, ponytail and shoe soles |
| [Anvil](anvil/character.json) | 18 | Forearm plates, cyan core and knee guards |
| [Lotus](lotus/character.json) | 22 | Open palm, horns, sash and tail |
| [Sable](sable/character.json) | 20 | Mask, hands and both scarf tails |

## Rebuild

Use Node 24 and local Chrome or Chromium. Run from the project root after `npm ci`. Use `CHROMIUM` for a custom browser path.

```sh
npm run guards -- bennu
npm run guards
```

The first command builds Bennu alone. The second builds all five. Open `out/guards/bennu/0000.png` to review the pose, `guard.obone` for the self-contained rig and `rig.json` for the binding report. To run the two steps separately, use the normal CLI.

```sh
npm run engine -- rig examples/bennu/character.json --out out/guards/bennu
npm run engine -- render out/guards/bennu/guard.obone --frame 0 --out out/guards/bennu
```

## Update the website

The [Move Lab](https://decision-crafters.github.io/character-engine/#roster) and homepage share a selection. Select **Illustrated** for the five guard poses and the two animated Renzo variants. The **3D originals** tab keeps the earlier moves and game pack separate. Link directly to a guard with [`?fighter=lotus#roster`](https://decision-crafters.github.io/character-engine/?fighter=lotus#roster).

Run `npm run guards:publish-assets` after editing the illustrated rigs. Use `npm run guards:publish-assets -- lotus` for a single fighter. This runs the renderer and writes frame zero, the skeleton overlay coordinates and a self-contained OpenBone file to `docs/guards/`. Check the results with `npm test` and commit the three files per fighter so Pages deploys them with the site.

## Joint placement

An optional layer field `bone` specifies `[jointX, jointY, tipX, tipY]` in full artboard units from the top left. For a forearm, place the joint at the elbow and the tip at the wrist. Positions use the same units as layer placement, so divide source pixels by density once. Give every layer a nonzero segment to use forward kinematics with explicit joints. Configure `parents` separately to control which parts move together. Omitting `bone` on all layers keeps the existing automatic joint and leg IK inference.

These are setup poses. The tests check the joint locations and whether each forearm carries the correct hand. The original drawings hide parts of the torso and limbs. I extended the artwork under overlapping joints with simple backing colors. Wide swings may reveal edges that need more drawing. Check contact and recovery before making full clips. The guard files contain setup poses only. [First Light](first-light/) uses the same illustrated layers and joints to build separate playable Sable and Bennu exports.

## Artwork

The transparent parts were traced from the first combat pose in the [Three-Fighter art sheets](https://github.com/decision-crafters/three-fighter/tree/87044b0d891249a5c011587cbbafe77d7f267df6/docs/art) at revision `87044b0`. Bennu uses `bennu/combat-poses.png`. The others use their names under `roster/`. [Source license](three/LICENSE).
