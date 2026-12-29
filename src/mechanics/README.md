# Optional mechanics for IKEMEN GO

## Mix two styles

Use Node 24, the reviewed [Story Director](https://github.com/open-fighter-labs/story-director) plan and trusted illustrated kits. Start in Story Director.

```sh
python3 -m story_director --file examples/the-open-door/story.json mechanics --mechanics mixed --fighter-style arin=powerhouse --fighter-style vesper=crossover --out private/mixed.json
```

In Character Engine, place the original voiced folders `od_arin` and `od_vesper` side by side under `private/kits`. Each folder needs its six matching files. The source kits and game are separate from these repositories.

```sh
npm ci
npm run mechanics:pack -- ../story-director/private/mixed.json private/kits --roster --out out/mixed
```

Use a fresh output folder. The command validates the selected adapters, builds each fighter independently and removes the new partial build on failure. A mixed draft with embedded mechanics also works. For a single kit, use its own folder and `--fighter arin` or `--fighter vesper` instead of the parent and `--roster`. Install the two output folders under `chars` in a private IKEMEN GO copy.

- **Arin · powerhouse.** Hold C to gain 32 power per tick. Release or take a hit to stop. Full meter spends 3,000 power and activates a gold aura. Normal attacks deal 120% damage for 360 active ticks, rounded to whole numbers. B consumes the form for the existing powered Exit Rush. It receives no extra multiplier. Tune `powerPerTick` from 10 to 60, `durationTicks` from 60 to 600 and `normalDamagePercent` from 101 to 150. The charge uses state 3300 and Arin’s existing animations and sound.
- **Vesper · crossover.** Land Z and press X during the hit. State 3200 spends 1,000 power and follows with four palm strikes. A block, miss or insufficient meter leaves the follow-up locked. B remains his reversal. This style keeps his original armor. Use `vesper=patina` for the alternate low-health form described below.

### Review in IKEMEN GO

Start both fighters at full life and zero power. With the Open Door stage installed, run the engine with `-p1 od_arin -p2 od_vesper -s stages/open_door.def -rounds 1 -time 60 -p1.ai 8 -p2.ai 8 -nomusic` for a separate CPU round. AI results vary.

For a repeatable showcase use a 22-second round, both AI settings off and the following AssertInput schedule during RoundState 2. These GameTime ticks assume the first active tick is 156. Adjust for other intros. Intervals include the endpoints. Hold individual buttons for two ticks. Uppercase F and B are relative directions, lowercase letters are attack buttons.

| Fighter | Scripted inputs |
| --- | --- |
| Arin | F 170–189, c 199–246, B 265–280, c 292–352, F 419–441, x 450, F 476–489, b 496, F 866–882, F 1108–1140, x 1147 |
| Vesper | F 170–195, x 225, B 270–292, F 389–420, F 870–887, z 895, x 910, x 914, F 1020–1085, b 1144 |

Vesper interrupted the first charge. Arin’s second attempt led to a 53-damage jab and a 16-hit rush. Vesper’s five-hit launch and ten-hit reversal left Arin at 541 life and Vesper at 539 at time. Separate checks confirmed early release, misses, guarding and insufficient meter. After the form expired, Arin’s jab returned from 53 damage to 44. In the recorded level 8 CPU match Vesper won by knockout with 319 life. These are functional checks. The sample is too small to assess balance. FightCheck passed Arin and flagged the two existing Vesper issues below. No other roster members or browser builds were tested.

## Patina Break

The first adapter targets the illustrated, voiced `od_vesper` kit from *The Open Door*. It needs that local six-file fighter folder and Node 24. The private character art, audio and engine are separate from this code. Use a trusted kit with the original palm states and RGBA SFF v2.01. Apply Fighter Audio first. Keep the original MUGEN build for comparison.

From a Story Director checkout, export a reviewed plan.

```sh
python3 -m story_director --file examples/the-open-door/story.json mechanics --fighter vesper --mechanics transformation,crossover --out private/mechanics.json
```

From Character Engine, supply the plan and the original folder. Adjust these local paths.

```sh
npm ci
npm run mechanics:pack -- ../story-director/private/mechanics.json private/od_vesper --fighter vesper --out out/patina
```

Install the new `out/patina/od_vesper` folder in an isolated IKEMEN GO copy. The adapter refuses to overwrite an existing kit. It accepts a story containing a plan or a `combat-mechanics/1` sidecar. Explicit off writes nothing. Only fighter rules marked `ikemen-kit` are eligible. Unknown or design-only fighter rules stop the build. The report lists team ideas separately. No assists or tag switches run in this build.

## Play the test

- **C** activates the usual powered counter at full meter above the threshold. At or below 30% life, while standing in control and outside an active power-up, C spends all remaining meter to trigger Patina Break once per round. Zero meter is allowed. A cyan material swap, shake, flash and deeper subsequent voice cues signal the change. The ordinary counter window expires separately.
- The second form walks at 125% speed and takes 120% damage. Edit `healthPercent` (1–99), `speedPercent` and `damageTakenPercent` (101–150) as whole percentages.
- **Z → X** in the second form cancels a confirmed shoulder check into four palm strikes. The final palm knocks down. A block or miss keeps the extension locked. If only air-combo is selected it costs 1,000 power instead. The AI uses the same hit condition.
- The aerial segment uses existing illustrated jump frames, matching collisions and a target bind. It is a sequence with a fixed follow-up. Free air movement, partner attacks, a new body silhouette and a branching story event are outside this adapter.

## Reproduce the review

Use the Open Door stage, music off, one 8-second round, `-p1 od_vesper -p1.life 370 -p2 kfm`. Script these inputs on the tested IKEMEN GO build via AssertInput, conditional on RoundState 2. Values are inclusive GameTime ticks. Adjust for different intro lengths. F and B are relative to facing.

| Side | Inputs |
| --- | --- |
| Vesper | F 211–232, X 237–238, B 270–280, C 352–353, C 430–431, B 508–521, F 527–539, Z 546–547, X 561–562 and 566–567 |
| Kung Fu Man | F 211–232, F 274–298, B button 300–301, F 340–364, B button 366–367 |

Both runs reached 307 and then 244 life. The second C activated only in the modified kit. The final sequence took Kung Fu Man from 956 to 877 life in the original and 956 to 782 in the alternate. Both rounds ended on time in Kung Fu Man’s favor. Repeat with Kung Fu Man holding back at ticks 546–590. Expect zero additional hits. At 300 starting life, activating from a distance then missing Z should also deny the chain.

FightCheck flagged the same missing 63 standard reaction sprites and MUGEN 1.1 distance expression on both kits. This is a short mechanics check. A multi-round run confirmed variable 51 returned to zero before round two. Run throw coverage, both orientations and the separate ten-fight benchmark before distribution. The generated RemapSprite controllers target IKEMEN GO. Keep these changes out of native MUGEN and browser exports.

## Add another fighter

Map that fighter’s own animations, unused state numbers, variables, costs, sprite groups and voice cues. Vesper uses variable 51, action 3100, state 3200 and alternate groups 20010–20017. Do not reuse those slots blindly. Keep the adapter and Story Director’s supported-fighter list in sync. Test thresholds, a real hit, a guard and a miss before enabling a new rule.

## The Last Warden

The Last Warden is the supernatural shadow of Vesper. Start with the original voiced `od_vesper` kit and Story Director’s `examples/the-last-warden/mechanics.json`. The boss uses the original rig, animation poses, portraits and sound bank, with new material passes, timed effects and commands. It does not ship the private kit.

```sh
npm run mechanics:pack -- ../story-director/examples/the-last-warden/mechanics.json private/kits/od_vesper --fighter warden --out out/boss
```

Install `out/boss/od_warden` in an isolated IKEMEN GO game. Keep the original fighter in place. The six runtime files contain the animations, collision data and sounds. The optional `frames/warden` directory contains the same art for review. Each of the three moves adds twelve fighter images and twelve effect images, split evenly between anticipation, active motion and recovery. Every image holds for four simulation ticks. The adapter rejects missing move definitions, incompatible counts and occupied state slots. It reuses the original hurt boxes, removes source attack boxes and adds contact windows specific to the new moves.

| Move | Command | State | Cooldown in ticks | Counterplay |
| --- | --- | --- | --- | --- |
| Threshold Step | Down + X | 3400 | 180 | Interrupt the doorway or punish the landing. It deals no damage. |
| Bell Toll | Down + Y | 3410 | 210 | Guard low or jump over the expanding wave. |
| Borrowed Time | Down + Z | 3420 | 300 | Guard before the flash or stay beyond the palm’s reach. |

The reference test used Arin’s powerhouse kit, the Open Door stage and scripted controls. The Warden stepped from 152 units away to 64, landed an 86-damage wave, and caught Arin for 110 with the clock palm. Arin blocked the second wave. The time call left the Warden at 699 life and Arin at 694. A balance assessment needs more matches. FightCheck still reports Vesper’s inherited missing reaction sprites and MUGEN 1.1 distance warning.

For a new boss, follow the Story Director frame brief. Replace the rig-specific pose table and effect drawing in `warden-art.ts` and the controller timings in `warden.ts` with a separate adapter. Recheck every attack against guard, interrupt, miss and recovery. Mark other moves design-only until they work in the target engine.
