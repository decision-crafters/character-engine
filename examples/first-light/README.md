# First Light

Build a three-fighter arcade kit from the illustrated examples. Renzo Sol uses the existing OpenBone export. Sable and Bennu use the layered art and joint definitions from their guard rigs. The canvas renderer in [cast.mjs](cast.mjs) poses the limbs, places each foot with a two-link leg solver, draws the scarf or wing motion and computes collision boxes before calling the MUGEN exporter.

## Build

Use Node 24, Python 3.9+, Chromium and ImageMagick with the `convert` command. Run from the repository root. Supply a local opaque 16 by 9 stage image with a walkable floor about 85% down the frame. The build scales it to 1280 by 720 and indexes it for SFF.

```sh
npm ci
npm run ikemen
python3 examples/first-light/build.py /path/to/your-stage.png
```

Open the two pose sheets under `out/first-light-build/` to review the animation keys. The same directory contains `First-Light-Anime-Arcade.zip`. The archive includes the three character folders, the shrine stage, [controls](README.txt), the optional launcher, a roster card and a checksum list. The game is separate. See the [Ikemen GO fork](https://github.com/decision-crafters/Ikemen-GO).

## Play

Install the kit as described in [README.txt](README.txt). From the installed game directory, try these commands with Python 3.

```sh
python3 play.py --mode solo --p1 sable --p2 bennu --cpu 4
python3 play.py --mode versus --p1 renzo --p2 sable
python3 play.py --mode watch --p1 bennu --p2 renzo
python3 play.py --mode ladder
```

The ladder reads the first match log and advances the winner to fight Bennu. The episode uses single-round, full-life matches with a 99-second timer and level 8 CPUs. New runs may have different results. Some related guard, fall and standing states reuse poses. The kit lowers the jump arc for widescreen play. The Windows launcher and native MUGEN remain unverified.

## Verify the recorded roster

The original production used a separate shrine painting. [episode.sha256](episode.sha256) records the exact character and stage files used for those two matches. To compare just the 18 fighter files from a rebuild with a different background, run this from the repository root on Linux.

```sh
(cd out/first-light-build/kit && grep '  chars/' ../../../examples/first-light/episode.sha256 | sha256sum -c -)
```

Use `sha256sum -c SHA256SUMS.txt` inside your own extracted kit to verify its contents. The source art, stage painting, recordings, story treatments and finished videos for a new production can live in its own private project directory. Only the build recipes and example identifiers belong here. See [art attribution](../GUARDS.md#artwork).
