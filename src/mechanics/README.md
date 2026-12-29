# Optional mechanics for IKEMEN GO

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
