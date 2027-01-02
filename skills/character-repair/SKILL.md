---
name: character-repair
description: Diagnose and repair malformed fighter artwork, stretched hands, detached feet, slipping joints, broken poses or sprite alignment in Character Engine. Inspect OpenBone motion, edit transparent PNG layers in GIMP, and compare a fresh render with the original before adopting a change.
---

# Character Repair

Use this when a creator points to a visual defect in a guard, attack, reaction or exported fighter. Preserve the character’s identity, handedness, proportions and combat settings. Work on a copy. Keep the approved fighter and its evidence intact.

## Find where the defect starts

1. Locate the editable source, the clip, the affected side and the first bad frame. Distinguish the fighter’s left from screen left. Check adjacent frames and the same limb in a second pose. Keep a matched before render with its scale, frame rate and frame numbers.
2. Follow the first broken stage in the table. Check the tools available locally. Use GIMP for layer edits when available, including its Script-Fu batch mode for measured, repeatable adjustments. Use the creator’s preferred editor when requested. An agent without an editor can still extract the PNGs and describe the correction. Report which steps actually ran.
3. With only a screenshot, identify visible symptoms and look for the corresponding artwork, rig or export. Label the cause provisional. If the source is missing, request the smallest useful input, such as the affected clip’s embedded-PNG `.obone`. A painted screenshot cannot establish a motion fix.

| First evidence | Action |
| --- | --- |
| Part is already malformed in the source art or isolated PNG | Compare against an approved pose. Check whether the hand is a single drawing or a glove plus separate fingers. Repair the damaged pixels or layer registration in GIMP. |
| Textures look correct but the hand or foot separates as a joint turns | Inspect the parent chain, pivot, inherited scale, deform keys, mesh weights and draw order in OpenBone. Check the wrist or ankle through its full rotation. Fix the smallest affected control or key and protect planted feet. |
| Only a rendered frame is wrong | Check the active clip, attachment switches, texture dimensions, transparency, draw order and clipping. Compare the same frame at the same scale in the authoring tool. |
| Render is correct but the game differs | Compare the packaged SFF sprite, axis, palette and AIR offsets, facing and duration with the PNG. Verify attack and body boxes against the visible contact. Fix the export source. |

## Edit an embedded texture

Run commands from the Character Engine checkout with Node 24 and dependencies installed. Check `npm run repair -- --help`. The helper accepts trusted, script-free OpenBone JSON with embedded PNGs and unique portable layer names (letters, digits, underscores and hyphens). For layered source files, edit a copy of the original layers and use that fighter’s build recipe. Do not rebuild an animated rig from a single guard pose.

Example for a Tavi test copy named `Broken.obone`. Substitute the actual clip, frame, scale and layer names. Use fresh directories for every pass.

```sh
npm run engine -- render Broken.obone --clip "Carry Through" --scale 2 --out before
npm run repair -- extract Broken.obone parts
```

- Inspect `parts/source.json` and the PNGs. Keep the manifest with the edits. Measure the intended pivot against a good adjacent frame or an approved drawing. Check the connected parts together before filling apparent holes.
- Open the affected PNG in GIMP. Duplicate its layer, hide the original and save an editable XCF. Restore the intended proportions, pivot overlap and local offsets without changing the canvas. When resizing, transform the layer around the joint and preserve padding. Keep a fill behind intact outlines. Redraw missing anatomy from a suitable reference when needed.
- Keep the working XCF outside the export path. Export the visible composite back into the extracted folder as an 8-bit RGBA PNG, with the original name and exact canvas dimensions. Reopen the XCF and check transparency and registration before applying.
- Apply only the selected names, without file extensions. The helper checks the original document digest, verifies the selected PNGs and refuses to overwrite the output. If the source changed, extract again and review the new layout before transferring edits.

```sh
npm run repair -- apply Broken.obone parts Candidate.obone forearmLeft handLeft indexLeft middleLeft ringLeft littleLeft thumbLeft
npm run engine -- render Candidate.obone --clip "Carry Through" --scale 2 --out after
```

The output is a separate rig. Every clip sharing those textures can change. Once approved, carry the correction back to the maintained source artwork or build recipe so regeneration keeps it.

## Review the result

Compare matching frames at play size and at a close zoom. Include guard, extension, contact, crossover, airborne motion and recovery when present. Check both hands, silhouette, wrist and ankle seams, foot planting and occlusion. Look for new gaps between keys and changes to other clips sharing the part. For a before-and-after video use the actual FPS from `sequence.json` in both inputs. This example expects complete sequences starting at frame zero.

```sh
ffmpeg -n -framerate 30 -i before/%04d.png -framerate 30 -i after/%04d.png -filter_complex "[0:v][1:v]hstack=inputs=2,scale=1600:-2,format=yuv420p" -an -c:v libx264 -movflags +faststart comparison.mp4
```

Show the creator the comparison (before on the left), changed layers or controls, unresolved defects and editable files. Report any change to timing or contact. Check the repair again from saved sources. A repeatable render alone cannot prove the anatomy looks right. Reserve pixel comparisons for a known clean reference and state the measurement used.

Keep a review candidate separate until the creator approves applying it broadly. For a playable export, follow the [Character Engine checks](../../SKILL.md#first-opponent-for-every-new-fighter) on the changed build, including strict FightCheck and live Kung Fu Man throw tests. Do not carry over an old certification or treat a solo render as a gameplay test.

See the [Tavi exercise](tavi.md) for the seven-layer example and its limits.

## Optional GIMP automation

For repeatable work, record the measured transforms with the source dimensions in a project-specific Script-Fu file. In GIMP 3, use a duplicate layer, keep the input hidden in the XCF, and export to a separate staging folder. Run only a reviewed local script on a copy. An example invocation for a project that supplies `repair.scm` is below.

```sh
gimp --version
gimp -nifsc --batch-interpreter=plug-in-script-fu-eval -b '(load "repair.scm")' --quit
```

On headless Linux, use a private display such as `xvfb-run -a` if available. Verify each output opens, check its dimensions and alpha, and compare the reopened XCF export with the candidate before copying the staging PNGs into the extraction folder. Check warnings even when the command exits successfully. For irreversible changes or uncertain measurements, inspect the candidate visually first.
