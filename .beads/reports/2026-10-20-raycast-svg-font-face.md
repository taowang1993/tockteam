# SVG Font Weight Matching

Source: 3d84b3de6a44bfe981ab2225daa2be883985e3ef. The pure helper selects a font face index and applied weight from a bounded, supplied set of canonical minimum/maximum weight ranges. The caller must first match family, width and style, and normalize any descriptor endpoints. [CSS Fonts4](https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm) defines the directional weight search, including the special 400–500 range and fractional variable weights. The helper retains fractional values and stable caller-order ties. It validates the whole set before atomically charging its cumulative work allowance (256 candidates, 8,192 work units).

The clean stub compiled and failed 27 intended behavior assertions among 40 cases; GREEN passed all 40. Three added precision cases then failed because distance subtraction collapsed two distinct fractional endpoints. Direct endpoint ordering fixed those cases. Final parent **8/8 tests** passed, including **43 synthetic range cases and 50 strict Host-model font cases (93 data cases)** plus 6 JavaScript tests within the passed count. Typecheck passed. Independent review passed **2/2 fixtures and 93 data cases**, with zero current findings. Counts overlap; tests and data cases are different units.

**Total confirmed findings: 1; fixed: 1; current: 0.**

1. **P3 — Distinct fractional fallback weights could rank as tied.** Affected path: src/user-raycast-menu-svg-font-face.h. Subtracting a much larger desired weight could round distinct lighter candidate weights to the same distance and select the wrong first face. Fixed by comparing endpoints directly; three behavioral REDs, 43-case GREEN and independent verification confirm the correction.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-face-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-face-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-face-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves six parent runs and 18 once-only wrapper/root/group observations, plus the independent run's separate custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 636 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

The helper is not production-integrated. The Foundation fixture compiles both Mac architectures but executes only the host slice. No actual font lookup, shaping, image decoding/drawing, native pixels, GUI or module loading occurred. Font family/width/style and character matching, the public native font adapter, text/tspan/glyph rendering, special strokes and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the old installed app is unchanged. The overall implementation continues.
