# Canonical SVG Font Style Coordinates

Source: a1f0a93aba818a8dc9203f4c80484c0f89d1c9b6. The shared matcher preserves the chosen fractional italic value or angle, including an engaged value of zero. It accepts one or both canonical style forms per face and returns exactly one selected coordinate. Width precedes style, then weight, following [CSS Fonts 4](https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm). For normal style, nonnegative angles are tried ascending, then nonnegative italic values, then negative angles closest to zero. Canonical italic bounds are 0..1, so the negative-italic phase is unreachable.

The caller supplies the forms that actually exist. The helper does not infer a normal angle form from raw italic metadata or apply both native axes. The existing static Face API now converts to this shared matcher while preserving its enum and zero-angle validation. Full-set validation includes unused forms; matching keeps stable ties and original indices. Invalid metadata and an exhausted second stage leave the incoming work count unchanged.

The compiled stub failed **37 intended assertions among 68 cases** before implementation. GREEN passed **2/2 fixtures and 121 cases** (68 styled and 53 existing static). Seven parent boundary additions expanded styled coverage to 75. Final parent **12/12 tests** passed, including **75 styled, 53 static metadata, 43 weight, 60 axis, 43 byte-table and 50 font Host-model cases (324 data cases)** plus 6 JavaScript tests within 12. Typecheck passed. Independent review passed **4/4 fixtures and 231 data cases**. Counts overlap; tests and data cases are different units.

**Total confirmed findings: 0.** Design-only and final review applied all three required review perspectives.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-style-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-style-native.test.ts tests/user-raycast-svg-font-match-native.test.ts tests/user-raycast-svg-font-face-native.test.ts tests/user-raycast-svg-font-axis-native.test.ts tests/user-raycast-svg-font-table-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-style-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves four parent runs and 12 once-only wrapper/root/group observations, plus independent custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 642 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

The helper is not production-integrated. Synthetic canonical forms do not establish raw axis interpretation or actual font availability. Universal fixtures execute only the host slice. Native style application, metadata reconciliation, family catalog matching, native metric provider, text/tspan/glyph rendering and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No actual font file or font lookup, shaping, image decoding/drawing, pixels, GUI, module loading, product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the installed app is unchanged. The overall implementation continues.
