# Kung Fu Man benchmark

Test one exported fighter in ten independent, single-round IKEMEN GO matches. Both CPU players use level 8, normal speed and a 99-second clock on the Training Room stage. The challenger starts on P1 for odd rounds and P2 for even rounds. Results are samples with engine-selected randomness.

For a [story-driven strength target](../fighter_lab/README.md#choose-a-story-target), pass the same optional `--story path/to/card.json` to `smoke` and `run`. Each saves the card before CPU play. Compare the ten scored starts in Fighter Lab. Range comparisons never gate compatibility.

## First fight

Use stock Kung Fu Man as the first opponent for each new fighter. After a static FightCheck scan, check guard, damage, throw action 820 and recovery with KFM as P1. Then use `smoke` to run one level-8 CPU check with KFM as P2. Inspect the result before starting `run`. A smoke report (`kfm-smoke/1`) never counts toward the ten-round benchmark (`kfm-benchmark/1`). The commands are independent so each can be repeated without replaying the other. No minimum win count applies. Use other roster opponents afterward or on explicit request for preview only.

## Checked export

Use Python 3.10+, Node 24 and the trusted Linux game described below. Install [FightCheck](https://github.com/open-fighter-labs/fightcheck) 0.2.0 or later in that Python environment. Use the default two-player keyboard layout, Xvfb, libX11, libXtst and Mesa. Install FFmpeg for `--record`. Only use trusted local fighters. The game executes their scripts.

```sh
python3 -m pip install ../fightcheck
export IKEMEN_GAME=/path/to/ikemen

# Existing fighter, including illustrated RGBA exports
npm run fighter:prepare -- --fighter work/medic --game "$IKEMEN_GAME" --out out/v1/chars --record

# Or build from authored indexed frames
npm run engine -- mugen work/medic/frames.json --id medic --strict-reactions --out out/v2/chars --record
```

For a legacy illustrated fighter with missing IDs, put reviewed pose PNGs and [the anchor manifest](../src/exporters/mugen/README.md#existing-full-color-kits) in `work/medic.reactions/`, or supply `--reactions path/to/reactions.json`. The exporter adds only missing entries. It can also expand the old CPU distance range to equivalent inclusive bounds and add a Null controller to an empty victory state matching the original template. It leaves custom state logic alone. Review the differences. Complete kits skip pose import.

Use a fresh destination. The illustrated example writes `out/v1/chars/medic` only on success. Look in `out/v1/chars.checks/medic/` for the original scan, then `preflight/` for the strict final scan, report, input events and engine logs. Correct failures at the source and use a new output path for each attempt.

- A strict scan must pass without errors or warnings. Character Engine independently checks all 63 keys, including all 11 throw keys. Missing art or anchors in an incomplete RGBA kit stops preparation.
- On two private displays, KFM walks into range and uses forward + Y. The challenger moves back for the edge trial. The checks require the 13 animation elements of action 820, release, nonlethal damage, landing, get-up, control and a successful walk. The edge trial must land farther to the right. Review the videos for visual defects. This measures the stock Training Room setup with normal walking and recovery states. Custom movement, throws or key bindings may need a dedicated test.
- `check` runs the same tests with temporary logs. `smoke` and `run` rerun them automatically and keep logs in their own `preflight/` folders. Neither drill counts as a CPU round. `verify` checks the CPU evidence separately. Stock game warnings in the engine logs are separate from static FightCheck findings. Certification remains optional.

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

Run from Character Engine. The preflight checks names and the SFF v2 directory, then requires strict FightCheck and both controlled throws. Each match uses a fresh temporary game copy with a read-only state observer in debug.lua, a private display and untouched fighter files. Only use trusted inputs. A copy does not sandbox executable code. Use a new output directory. Optional `--jobs 2` through `--jobs 4` run multiple copies if CPU, RAM and disk allow. The default is one. Recordings are silent 640×480 MKV captures. They can include startup time and software rendering delays.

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
