# Fighter Lab

Review a fighter's strength **at this point in the story** with a human creator and an optional AI assistant. A rookie can lose ten times and still show a promising counter. An experienced champion can dominate yet give opponents a clear opening after a miss. The creator decides which tradeoff fits. Gameplay compatibility, certification and story branching stay separate.

## Prepare the review

1. Copy [Arin’s story card](../examples/the-open-door/arin.story.json). Match the fighter profile’s id. Use the title, role and a scene from the creator or Story Director. Include the source when available.
2. Write the proposed strength and vulnerability in plain language. Say which are narrative and which should show up in combat. Use `favored`, `even`, `underdog` or `open` for this matchup. Choose `open` if the story leaves it undecided. A later chapter can use another card for the same fighter.
3. Follow the [Kung Fu Man benchmark](../benchmark/README.md). Keep the smoke round separate. With Python 3.10+ from the repository root, point the lab at the ten-round folder.

```sh
npm run fighter-lab -- out/arin-kfm --story examples/the-open-door/arin.story.json --out out/arin-brief
```

The command replays the log analysis, checks the saved report and writes a new folder. Open `index.html` offline. Add `--portrait path/to/cutout.webp` for a portrait and `--replays` for ten local silent MP4s from the benchmark’s recorded MKVs. Replay export requires FFmpeg. It skips detected black startup frames and leaves the source recordings intact. The playback clock includes introductions and pauses, while the table reports engine time.

## Invite a second opinion

Give `out/arin-brief/brief.json` to your chosen AI assistant. Ask it to follow the prompt in the file and fill in the response template. Save only the resulting object to `out/arin-advice.json`. The lab makes no model calls and sends no files. Check the assistant’s claims against the cited rounds. Round references are validated, interpretations still need human judgment.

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
