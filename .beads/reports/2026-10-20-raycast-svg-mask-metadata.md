# SVG Mask Geometry and Luminance Metadata

Source: a6b48ce2169e49fe7a0b7e2455843a34de7e10fa. The pure helper resolves admitted mask references, separate content/region coordinates, optional explicit crop, font/percentage lengths and original/copy definition styles. It also converts synthetic premultiplied sRGB bytes to luminance coverage. It is not connected to production drawing.

The defaults follow [CSS Masking1](https://www.w3.org/TR/css-masking-1/#MaskElement): an explicit region attribute enables cropping, with missing fields using -10%/-10%/120%/120%; an absent region stays uncropped. Missing mask references become transparent black. Root opacity is preserved as a computed inheritance value, but the future renderer must ignore its own effect. [SVG2 object-box rules](https://www.w3.org/TR/SVG2/coords.html#ObjectBoundingBoxUnits) govern zero extents. [CSS Transforms applicability](https://www.w3.org/TR/css-transforms-1/#transformable-element) and [SVG2 renderable elements](https://www.w3.org/TR/SVG2/render.html#TermRenderableElement) exclude the mask root from transforms. These standards interpretations still require native/browser parity checks.

[Filter Effects luminanceToAlpha](https://www.w3.org/TR/filter-effects-1/#feColorMatrixElement) supplies 0.2126/0.7152/0.0722. Weighting the admitted default sRGB premultiplied channels equals luminance times alpha without dividing by alpha. The helper rejects invalid premultiplied samples and rounds once. Actual native pixels, font/image queries, image decode and drawing were not executed.

Clean stub RED compiled and failed 23 behavioral assertions. GREEN passed 26 metadata vectors plus 11 synthetic arrays; source/copy ancestry additions raised the metadata count to 29. Final parent checks passed **3/3 fixtures with 105 Host metadata vectors and 11 synthetic color arrays (116 data cases)**, zero failures/skips; noEmit passed. The independent all-three-reference review and its own mask/clip run are recorded in the proof. Counts overlap.

**Total confirmed current findings: 0.** No native/signed/installed/visual acceptance is established. The fixture compiles for arm64/x86_64 but executes the host slice only; this helper is not included in the production bridge yet.

Final effective commands, through the safe bounded runner with explicit selected-input snapshots:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-mask-metadata-final-parent-focused-20261020-a --test --test-concurrency=1 --test-timeout=180000 tests/user-raycast-svg-mask-native.test.ts tests/user-raycast-svg-clip-native.test.ts tests/user-raycast-svg-gradient-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-mask-metadata-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof saves five parent runs and 15 once-only wrapper/root/group cleanup observations, actual logs and pre/post hashes. Fixture children are solely owned by runOwned; private roots are identity-checked before removal. No historical process was queried again. The proof omits binary contents and is capped at 4 MiB. All 632 saved-source pins match; 37 requirement IDs remain unique and both completion flags remain false.

Production mask painting and group composition, text/ex, special strokes, native pixels, GUI screenshots, Electron/package loading, installed and human/full acceptance remain open. No product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the old installed app is unchanged. The overall goal continues.
