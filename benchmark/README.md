# Kung Fu Man benchmark

Test one exported fighter in ten independent, single-round IKEMEN GO matches. Both CPU players use level 8, normal speed and a 99-second clock on the Training Room stage. The challenger starts on P1 for odd rounds and P2 for even rounds. Results are samples with engine-selected randomness.

## First fight

Use stock Kung Fu Man as the first opponent for each new fighter. After a static FightCheck scan, check guard, damage, throw action 820 and recovery with KFM as P1. Then use `smoke` to run one level-8 CPU check with KFM as P2. Inspect the result before starting `run`. A smoke report (`kfm-smoke/1`) never counts toward the ten-round benchmark (`kfm-benchmark/1`). The commands are independent so each can be repeated without replaying the other. No minimum win count applies. Use other roster opponents afterward or on explicit request for preview only.

## Run locally

Use a trusted Linux installation of the [tested IKEMEN GO fork](https://github.com/open-fighter-labs/Ikemen-GO/commit/9097056ff36da9019ab7820e0e19892372ca1078) with its stock debug Lua functions, Kung Fu Man, stage0 and default gameplay settings. Provide Node 24, Python 3.10+, Xvfb with displayfd support, Mesa, and FFmpeg for optional recording. Supply a self-contained character folder with a matching folder name, DEF and SFF filename. Keep generated folders outside the game and fighter directories. For example, put a separate copy of Arin under out/chars/od_arin.

```sh
npm run benchmark -- check --game ../ikemen --fighter out/chars/od_arin --profile examples/the-open-door/arin.profile.json
npm run benchmark -- smoke --game ../ikemen --fighter out/chars/od_arin --profile examples/the-open-door/arin.profile.json --record --out out/arin-first
npm run benchmark -- verify out/arin-first
# Review out/arin-first/review.html before the series

npm run benchmark -- run --game ../ikemen --fighter out/chars/od_arin --profile examples/the-open-door/arin.profile.json --record --out out/arin-kfm
npm run benchmark -- verify out/arin-kfm
```

Run from Character Engine. The preflight reads the SFF v2 directory using the exporter's standard IDs and checks names. Each match uses a fresh temporary game copy with a read-only state observer in debug.lua, a private display and untouched fighter files. Only use trusted inputs. A copy does not sandbox executable code. Use a new output directory. Optional `--jobs 2` through `--jobs 4` run multiple copies if CPU, RAM and disk allow. The default is one. Recordings are silent 640×480 MKV captures. They can include startup time and software rendering delays.

## Remember an individual fighter

Copy [Arin's profile](../examples/the-open-door/arin.profile.json) to a stable location for each fighter. Keep the story ID, character folder and DEF internal name distinct. Choose the author's intended style before testing.

- `combo` and `powerUp` accept low, medium or high. Power can also be off. Set a concrete positive `comboTarget` in hits. A short-combo grappler can have a target of two while a rushdown fighter has twelve.
- Map `specialStates`, `powerStates` and `poweredStates` to distinct integer state numbers in the actual CNS. Supply empty power arrays when power is off. The final array can be empty for passive buffs.
- These fields describe design intent and measurement. They never alter CPU settings, force attacks or change the winner. Author combat changes in the kit and rerun. Keep one profile per character and build. Reuse it for later stories.

## Review evidence

Open `review.html`. The folder includes a frozen `manifest.json`, `report.json`, and the raw `round-NN/result.txt` and `engine.log` files. Keep the folder together. Verification recalculates the report from those logs and manifest. It detects mismatches and repeated traces. It cannot authenticate the origin of untrusted logs. File digests identify the tested kit. Rerun after changes. Do not commit private fighters, game files, videos or raw logs.

The game clock uses 60 ticks per second. Combo peaks use the engine's team combo counter. Attempts count observed entries into mapped states. A connection requires a positive moveHit during that entry, counted once per attempt. Helper or projectile hits can require separate checks. Power-up entries do not prove a buff finished activating. Blocks count guard hit-state entries 150–155, including transitions. Recovery counts returns to control after states 5000–5299.

Check both sides, every warning, guard and recovery, offensive variety, power use, camera framing and possible loops. Missing observations require investigation or a controlled input test. Run the forced close-range throw test separately. A complete directory and ten wins cannot certify compatibility. Never use these outcomes as story matches. Native MUGEN and Fighter Factory checks remain separate.

Run the offline unit tests with `python3 -m unittest discover -s tests -p test_benchmark.py`.
