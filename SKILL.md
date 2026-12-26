---
name: character-engine
description: Build and review OpenBone rigs from separated PNG layers, render individual poses and animated sprite sequences, and export AnimSpec packs or playable fighting game characters.
---

# Character Engine

Use a checkout with Node.js 24 and run commands from its root. Read README.md for file formats and tool requirements. Use only trusted local artwork and scripts.

1. Inspect the original art and any approved poses. For a new character prepare a character.json and separate transparent PNGs in its own folder. Preserve the original artwork. Report missing layers explicitly.
2. Run npm ci and npm test. Run the rig command on the manifest, examine the reported warnings and check which layers follow the head, torso, hands and feet. Correct parent rules in the manifest.
3. Render one guard or requested pose. Use the approved image beside it at the same scale, including a game-size view when appropriate. If the user wants review after each render, stop and wait for feedback.
4. For motion, use an authored OpenBone clip. The Renzo example demonstrates contact deformation, timing and motion checks. Check foot placement, joint continuity, silhouette and loop boundaries. For a new character supply a compatible clip before attempting a full sequence.
5. Export the requested formats. Keep generated media in out/. Use the standalone MUGEN exporter for playable builds. Use trusted input for the optional Three-Fighter importer. Distinguish package validation from an in-game test.

## Reviewing the rooftop round

Run `npm run combo` for the solo sequence or `npm run fight` for the full mirror match. Use `npm run fight:video` after a full build to revise the choreography without repeating the WebGL captures. Review both guard and hit frames, the clearance of the low shot, the projectile clash, the knockout landing and the winner pose. Check the encoded duration against the output clock in `out/fight/timeline.json`. Test the playable fighters separately. Use `npm run ikemen`, or `npm run ikemen:pack` when both pose banks exist. Run the private-display match check documented in README.md and inspect the actual round before reporting gameplay results. Keep the trace probes out of published packs.


## Reviewing a playable character

Review each new animation at contact and recovery before packaging it. Check foot placement and air motion at game scale. Inspect the rig-derived attack and body boxes in the move lab. For an existing Three-Fighter render use `npm run engine -- mugen path/to/frames.json --id fighter_name`. Report the placeholder actions explicitly. Run the Linux input and CPU round tests separately. Record the exact tested engine and distinguish native MUGEN and Fighter Factory checks from Ikemen GO results.
