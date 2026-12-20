# TockLauncher Image Masks

December 20, 2026 · [Review 48 screenshots](review.html) · [Mac menu comparison](screenshots/menu-dark.png) · [Recorded measurements](proof.json)

## Confirmed Findings

Two confirmed findings, both fixed in source.

1. **Medium · Cropping in the launcher.** In `src/user-raycast-grid-image-renderer.ts`, the mask included the space around a fitted picture. A circle could show too much of a tall or wide image. Rounded corners could stay square. Commit `4fef44be` sizes the image and tint together after decoding. Six of eight original screenshots failed at least one pixel check. All 132 sample points passed after the change, and both fill-mode controls stayed byte-identical. The regression in `tests/user-raycast-grid-content.test.ts` failed before the fix and passed after it.
2. **Medium · Cropping in Mac menu icons.** In `src/user-raycast-menu-native.mm`, AppKit clipped the full 32 × 32 canvas. A wide image filled 32 × 16 pixels even with a circle mask. A rotated fallback filled 16 × 32. The rounded examples were identical to the unmasked images. Commit `4f396b99` clips the image after rotation and scaling. Both circles now occupy the centered 16 × 16 square. The opacity of the outer corner of each rounded image dropped from 255 to 20 on a scale of 255. The other 15 control cases retained all their pixel hashes. The offscreen test in `tests/user-raycast-menu-artwork-pixels-native.test.ts` reproduced the old dimensions before the fix.

## What the Images Show

- **Before and After** compares the launcher at `da6b8ece` and `4fef44be`. The first issue shows up most clearly on the solid tiles in **Rounded Corners** and **Circular Crop**.
- **Mac Menu Icons** shows pixels drawn by the production AppKit drawing functions at `4fef44be` and `4f396b99`. The wide primary image is the light example. The dark example uses the rotated fallback. Each pair uses the same input and a 5× enlargement. The 12 offscreen draws matched the independent test hashes, including both returns to light mode. These comparisons do not exercise a live system menu.
- **Appearance Changes** and **Fallback Images** use the launcher renderer at `4fef44be`. The later commit changes only the Mac drawing function and its test. The captures use a 1512 × 949 CSS viewport at 2× with no active skin. The gallery crops to the launcher in the browser and preserves the full screenshots.

## Additional Checks

A local command imported the public SDK and supplied 14 combinations of packaged files, inline data, loopback URLs, simulated Finder icon lookups, appearance pairs and fallbacks. The child reported 13 image locations per combination. The browser replayed the resulting frames in order, one view at a time. The empty states omitted collection rows.

The ten views in two appearances produced 280 screenshots. All 868 visible center samples matched the expected tint. Across 820 frame observations, 400 were loading and 420 had an image. The final image resolved in every case. I inspected the 40 visually distinct captures. The launcher switched among eight appearance combinations and returned to the original one in each capture.

The first capture of a quickly loaded asset could show **No Options** while the dropdown was still initializing. Waiting for both dropdowns to initialize produced **Milestone** in all 196 applicable views. The open filter kept **Mile** and its focus across the updates.

The separate full-gallery check covered 153 states in light and dark mode. Of the 306 screenshots, 292 were identical to each prior set. Differences in the other 14 were limited to generated identifiers, calendar indicators and date suggestions. The browser reported no runtime errors.

These checks narrow the two partial artwork entries in the compatibility review. They use synthetic data and offscreen rendering. Signed desktop acceptance, actual Finder icons, global shortcuts and spoken feedback require separate evidence. No installation or distribution claim follows from this review.

## Verification

The focused launcher run passed 152 tests. The focused Mac menu run passed 166 tests in 30 files. Both TypeScript checks passed. Run these commands from the project root with the staged Node runtime. The Mac artwork test uses AppKit and a local compiler. The final command verifies the saved evidence without starting a browser.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap --test-name-pattern='contained masks' tests/user-raycast-grid-content.test.ts
.stage/node-runtime/bin/node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-grid-content.test.ts tests/user-raycast-action-images.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-detail-images-renderer.test.ts tests/user-raycast-dropdown-images-renderer.test.ts tests/user-raycast-empty-images-renderer.test.ts tests/user-raycast-grid-accessory-renderer.test.ts tests/user-raycast-list-images.test.ts tests/user-raycast-list-accessory-renderer.test.ts tests/user-raycast-markdown-images-renderer.test.ts tests/user-raycast-image-browser-palette.test.ts
TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE=run .stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-menu-artwork-pixels-native.test.ts
TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE=run .stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-menu*.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
python3 -IB .beads/reports/2026-12-20-raycast-image-masks/verify.py
```
