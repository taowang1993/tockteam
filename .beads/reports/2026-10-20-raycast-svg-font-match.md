# Default SVG Font Face Matching

Source: 16daedf222b8cb3ca26dda45dc3f2e7a6de94c38. The helper selects a face for the normal width and style used by the admitted SVG model. It filters canonical metadata by width, then style, then weight, following [CSS Fonts4](https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm). Supported ranges produce applied width, angle and weight values; the result preserves the original face index and stable caller-order ties. The caller owns family matching and raw descriptor/axis normalization.

Whole-set validation includes trailing and filtered-out faces. A local counter charges input faces plus the surviving weight candidates, then publishes the count only after full success. An exhausted second stage leaves the original count unchanged. Candidate count is capped at 256 and cumulative work at 8,192. Normal/Italic metadata uses canonical zero angle; Oblique metadata carries CSS angle ranges.

Initial run a failed compiler setup because Apple also defines Style; it is not behavioral RED. Qualifying the fixture cast allowed run b to compile the stub and fail 23 intended behavior assertions among 40 cases. GREEN passed 40 cases; thirteen parent boundary additions passed 53. Final parent **9/9 tests** passed, including **53 synthetic face cases, 43 synthetic weight cases and 50 strict Host-model font cases (146 data cases)** plus 6 JavaScript tests within the passed count. Typecheck passed. Independent review passed **3/3 fixtures and 146 data cases**. Counts overlap; tests and data cases are different units.

**Total confirmed findings: 0.** The prior weight-only precision finding remains fixed and is recorded in its earlier report.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-match-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-match-native.test.ts tests/user-raycast-svg-font-face-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-match-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves six parent runs and 18 once-only wrapper/root/group observations, plus the independent run's separate custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 637 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

This helper is not production-integrated. Synthetic metadata is not an actual font catalog. Universal Foundation fixtures execute only the host slice. Family/localized-name/character matching, font tables/variation normalization, the native metric provider, text/tspan/glyph rendering, special strokes and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No native font lookup, shaping, image decoding/drawing, pixels, GUI, module loading, product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the old installed app is unchanged. The overall implementation continues.
