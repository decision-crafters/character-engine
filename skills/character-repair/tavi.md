# Tavi Rook · Carry Through

The damaged copy had a detached glove, a compressed forearm, displaced fingers and a hole through a patch of flat shading. The original rig had 28 embedded images. Tavi’s lead glove and five fingers were separate pieces. Painting all the fingers onto the glove would have drawn them twice during motion.

## Measured GIMP correction

The following values belong only to the controlled Tavi exercise. The experiment deliberately introduced known transformations. Use the actual artwork and joint locations to measure any other fighter.

| Image | Damaged layer rectangle including padding | Left, top | Flip back vertically |
| --- | --- | --- | --- |
| forearmLeft | 433 × 125 | −60, 120 | No |
| handLeft | 114 × 80 | 50, 0 | No |
| indexLeft | 80 × 27 | 6, 0 | Yes |
| middleLeft | 65 × 25 | 25, 1 | No |
| ringLeft | 75 × 21 | 8, 17 | Yes |
| littleLeft | 44 × 32 | 22, 7 | No |
| thumbLeft | 45 × 60 | 28, 2 | Yes |

1. In GIMP 3.0.4, duplicate each damaged layer. Hide the input. Recover the rectangle in the table with Layer Boundary Size, shifting the content by the negative of the listed offsets.
2. Rescale only that layer to the size recorded in the extraction manifest using NoHalo. Align its top left to the canvas origin and correct the listed flips.
3. On the 304 × 247 forearm canvas, sample the intact midtone (`#cd6b32`). Place a 46 × 48 ellipse at (126, 95) on a transparent layer underneath the arm. The original ink and shadow remain above the patch.
4. Save seven XCFs. Export and apply all seven layers as shown in [Character Repair](SKILL.md). Check frames 0, 28, 53, 84, 98, 140, 168 and 217, then watch the whole sequence. Frame 98 shows the wrist clearly during the jump. Frame 84 exposes overlap with the other arm.

## What the test established

The repair used damaged artwork and known geometry. Clean pixels were reserved for evaluation. Across 218 transparent frames at scale 2, aggregate absolute error fell by 98.3% against the approved reference. For each pixel we compared premultiplied red, green, blue and alpha, summed the absolute differences and divided the reduction by the original error. Resampling left slightly softer edges.

Reopening the XCFs and rendering again reproduced all 218 repaired PNGs byte for byte. That result covers the tested clip. Unknown distortions, missing anatomy, other clips and in-game collision behavior require separate checks.

A separate pass starting again from the damaged artwork produced a one-unit change in one channel of one forearm pixel. After rendering, at most four pixels per frame differed by one channel level. Distinguish a repeat render of the same saved layers from repeating an editor operation. Inspect decoded pixels and the visible joint before treating a file mismatch as a new defect.
