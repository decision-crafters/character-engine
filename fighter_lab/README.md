# Fighter Lab

Review a fighter's strength **at this point in the story** with a human creator and an optional AI assistant. A rookie can lose ten times and still show a promising counter. An experienced champion can dominate yet give opponents a clear opening after a miss. The creator decides which tradeoff fits. Gameplay compatibility, certification and story branching stay separate.

## Choose a story target

Before any match, pair a story card with the fighter profile. [Lumi Ash](../examples/the-open-door/lumi.story.json) is a projectionist who finds openings in discarded moments. Her [profile](../examples/the-open-door/lumi.profile.json) maps Jump Cut and Second Exposure to the states in her playable kit. Her proposal is 4–6 wins. A separate question asks whether she catches committed attacks and turns them into longer strings. Even a 5–5 record cannot answer that question alone.

| Tier | Suggested wins out of 10 | Story cue |
| --- | --- | --- |
| beginner | 0–2 | Learning the first technique |
| underdog | 2–4 | Facing a more experienced rival |
| competitor | 4–6 | Trading openings with a peer |
| elite | 6–8 | Usually controlling the matchup |
| master | 8–10 | Sustaining a clear advantage |
| boss | 9–10 | Intended to overwhelm this opponent |

These are starting points for this opponent and chapter. Use the creator’s range, including a single value if appropriate. The optional `target` object requires a listed `tier`, whole `minWins` and `maxWins` between 0 and 10 inclusive, a `rationale` and a concrete `styleCheck`. Leave out the entire object if the matchup has no proposed range. The qualitative `expectation` remains a separate creator discussion.

### Record the prediction

Use a checked export and a fresh folder for each sample. The same card goes to smoke, run and review.

```sh
card=examples/the-open-door/lumi.story.json
profile=examples/the-open-door/lumi.profile.json
fighter=out/build/chars/od_lumi
python3 -m benchmark smoke --game "$IKEMEN_GAME" --fighter "$fighter" --profile "$profile" --story "$card" --record --out out/lumi-first
python3 -m benchmark verify out/lumi-first
# Inspect the smoke round before running the series
python3 -m benchmark run --game "$IKEMEN_GAME" --fighter "$fighter" --profile "$profile" --story "$card" --record --out out/lumi-kfm
python3 -m benchmark verify out/lumi-kfm
npm run fighter-lab -- out/lumi-kfm --story "$card" --out out/lumi-review --replays
```

The benchmark stores the card in the manifest before CPU play. Fighter Lab rejects a different card for that series. Older evidence without a stored card can still be reviewed. Any new target for those fights is labeled **retrospective**. This records local intent without authenticating when the files were created.

Only wins count toward the range. Draws remain draws and all ten starts stay in the sample. The lab reports below, within or above the inclusive range and groups special connections, powered connections and combo observations by outcome. Check timing and opponent behavior in the replays. Use controlled drills to distinguish a counter from a lucky opening. One series can motivate another test. Neither the range nor a style observation changes eligibility, AI weights, damage or the story.

## Prepare the review

1. Copy [Arin’s story card](../examples/the-open-door/arin.story.json). Match the fighter profile’s id. Use the title, role and a scene from the creator or Story Director. Include the source when available.
2. Write the proposed strength and vulnerability in plain language. Say which are narrative and which should show up in combat. Use `favored`, `even`, `underdog` or `open` for this matchup. Choose `open` if the story leaves it undecided. A later chapter can use another card for the same fighter.
3. Follow the [Kung Fu Man benchmark](../benchmark/README.md). Keep the smoke round separate. With Python 3.10+ from the repository root, point the lab at the ten-round folder.

```sh
npm run fighter-lab -- out/arin-kfm --story examples/the-open-door/arin.story.json --out out/arin-brief
```

The command replays the log analysis, checks the saved report and writes a new folder. Open `index.html` offline. Add `--portrait path/to/cutout.webp` for a portrait and `--replays` for ten local silent MP4s from the benchmark’s recorded MKVs. Replay export requires FFmpeg. It skips detected black startup frames and leaves the source recordings intact. The playback clock includes introductions and pauses, while the table reports engine time.

## Compare an unchanged fighter

Keep the first folder. Run the same benchmark command with the same story card and profile in a fresh directory, such as `out/lumi-retest`. Verify both sets, then add the original evidence as the baseline.

```sh
npm run fighter-lab -- out/lumi-retest --baseline out/lumi-kfm --story examples/the-open-door/lumi.story.json --out out/lumi-comparison --replays
```

Fighter Lab checks both reports against their logs, requires identical manifests and rejects shared match traces. This comparison is for repeatability. A new build, story or ruleset needs its own review. Read each ten-round result against its original target. The combined column sums wins and connections over twenty starts and shows the highest combo across both sets. A connection means at least one hit.

Switch between **First 10** and **Retest** in round evidence. Append `?set=first&round=3#rounds` to the page URL to open a specific earlier round. The numbers identify independent fights, without shared random seeds. Keep the same `--baseline` when importing advice or a creator decision. Comparison IDs bind both series. Advice notes and the decision apply to the retest. Recordings stay local.

## Invite a second opinion

Give `out/arin-brief/brief.json` to your chosen AI assistant. Ask it to follow the prompt in the file and fill in the response template. Save only the resulting object to `out/arin-advice.json`. The lab makes no model calls and sends no files. Check the assistant’s claims against the cited rounds. Round references are validated. Interpretations still need human judgment. Advice may propose `keep`, `retest`, `strengthen`, `weaken`, `refine` a technique, or `reconsider` the story. The existing `adjust` option also works. Only the creator records a decision.

```sh
npm run fighter-lab -- out/arin-kfm --story examples/the-open-door/arin.story.json --advice out/arin-advice.json --out out/arin-review --replays
```

Open the new page. Contrast a close win and a loss if available. Check the technical observations even when the outcome fits the story. A missed observation can call for a controlled test. A broken throw, bad state or crash needs a technical fix regardless of the story.

## Record the creator’s choice

Set the intended matchup, choose **Keep**, **Adjust** or **Retest**, pick a focus and explain why. Download the decision to `out/arin-decision.json`. The browser does not submit it anywhere. To record it locally, reuse the same story, benchmark and advice. Omit `--advice` if the creator reviewed without it.

```sh
npm run fighter-lab -- out/arin-kfm --story examples/the-open-door/arin.story.json --advice out/arin-advice.json --decision out/arin-decision.json --out out/arin-recorded
```

The new `review.json` holds the evidence summary, advice and decision. The review ID binds the report, including build and log hashes, to the story. The advice ID guards against stale replies. These IDs do not authenticate authors or videos. The lab makes no fighter edits. For a requested adjustment, preserve the baseline, try one change on a copy and repeat the benchmark. Keep private media and generated reviews outside Git.
