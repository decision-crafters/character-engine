# Six Three.js fighters

[Inspect the poses and boxes](https://open-fighter-labs.github.io/character-engine/?view=3d#roster) · [Watch three Ikemen GO match excerpts](https://open-fighter-labs.github.io/character-engine/three/matches.mp4) · [Download the six fighters](https://open-fighter-labs.github.io/character-engine/three/three-fighters.zip)

These editable examples share a skinned GLB. Each fighter has a costume, palette, camera and bone keyframes under [fighters](https://github.com/open-fighter-labs/character-engine/tree/main/examples/three/fighters). Renzo 3D is the original mesh version. Sol and Tide use a separate layered PNG rig.

## Play in Ikemen GO

Copy the six folders inside the archive’s `chars/` into the game’s `chars/`. Back up any existing folders with the same names. Add the following lines under `[Characters]` in the active screenpack’s `select.def` (usually `data/select.def`) and restart the game.

```ini
tf_bennu
tf_kaia
tf_anvil
tf_lotus
tf_sable
tf_renzo
```

Use left and right to walk. Hold back to block. The table uses the default P1 keyboard bindings for game buttons x and y. P2 uses R and T.

| Fighter | Appearance | A · 45 damage | S · special |
| --- | --- | --- | --- |
| Bennu | Comic | Wing Slash | Phoenix Rise · 85 |
| Kaia | Arcade | Flash Jab | — |
| Anvil | Comic | Pile Driver | — |
| Lotus | Comic | Petal Strike | — |
| Sable | Anime | Fox Kick | Moon Arc · 85 |
| Renzo 3D | Anime | Iron Cross | Blue Comet · 65 |

**Animation coverage** is limited to idle, walk, and the attacks above. Backward walking shares the walk sequence. Each fighter reuses the first idle pose for 82 common actions including get-hit, crouch, jump and win. The game still runs their common state logic. The game supplies common sounds. The versus portrait is enlarged from the small portrait. Treat these as playable examples for testing poses and attacks. Balance, native MUGEN and Fighter Factory remain unverified.

## Render and edit

From the Character Engine root with Node 24, run `npm ci` and install Chromium or Chrome. Set `CHROMIUM` to the browser executable if it is outside the standard Linux paths. The example bundles Three.js locally, embeds the included model and renders offline. No separate checkout or PNG preparation is needed.

```sh
npm run three:render -- bennu
npm run three:pack -- bennu
```

Edit a fighter’s `character.json` to change its attachments, scale and palette. Edit the JSON files under `moves/` for poses and timing at 60 ticks per second. Use unique action groups. Inspect the first idle frame in `out/three/bennu/frames/0_0.png`, then check contact and recovery. Each move’s opening pose is captured again at the end to catch stale outlines. The renderer also checks for clipping and missing bones. It writes the cropped indexed PNGs, portrait, axes and collision boxes to the fighter’s output directory. The packer uses the [MUGEN exporter](../../src/exporters/mugen/) and bakes comic ink into the three comic fighters. Inspect `out/three/bennu/report.json` for bindings and placeholder IDs. The playable folder is `out/three/chars/tf_bennu/`.

Run `npm run three` to rebuild all six fighters. Then use `npm run three:publish-assets` with Python 3 to refresh the Move Lab sprites, collision data and ZIP in `docs/three/`. The silent match reel is a separate recording from Ikemen GO. The viewer holds the fighter’s origin still and previews the projectile during the cast. Check actual travel, gravity and hit timing in game.

## In-engine checks

Use a trusted Linux game installation with the [match test requirements](../../README.md#rebuild-and-test). Use the [first-opponent workflow](../../SKILL.md#first-opponent-for-every-new-fighter) for each new export. For example, preview Bennu against stock Kung Fu Man with `xvfb-run -a python3 examples/renzo/ikemen/round.py ../Ikemen-GO --root out/three --p1 tf_bennu`. Resolve placeholders before qualifying a build.

The following explicit roster pairs are subsequent input and matchup regressions. Run them from the project root on private virtual displays.

```sh
for pair in "bennu kaia" "lotus anvil" "sable renzo"; do
  set -- $pair
  xvfb-run -a python3 examples/renzo/ikemen/smoke.py ../Ikemen-GO --three "$1" "$2"
  xvfb-run -a python3 examples/renzo/ikemen/round.py ../Ikemen-GO --root out/three --p1 "tf_$1" --p2 "tf_$2"
done
```

On [Ikemen GO 9097056](https://github.com/open-fighter-labs/Ikemen-GO/commit/9097056ff36da9019ab7820e0e19892372ca1078), all nine keyboard attacks dealt damage and recovered. Both rising attacks left the ground. Blue Comet spawned an independent projectile. All three CPU rounds finished. The input probe runs only on temporary game copies. Results go under `out/three/`.

## Source and changes

Adapted from [Three-Fighter at 87044b0](https://github.com/open-fighter-labs/three-fighter/tree/87044b0d891249a5c011587cbbafe77d7f267df6) under the [MIT license](LICENSE). The shared [Quaternius Animated Human](assets/LICENSE-Quaternius-Animated-Human.txt) is CC0. The standalone renderer uses Three.js r184. Pixel shading can differ from the earlier renderer. All 564 original frame dimensions and collision boxes were preserved. Phoenix Rise now takes off on tick 6 so Bennu can connect with Kaia before rising. Blue Comet uses the lead hand position at release.
