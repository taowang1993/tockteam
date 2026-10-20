# Bounded SVG Font Variation Metadata

Source: 054946a13d6e6bba44ed4d9c86f926ae4feedf0d. The helper preserves supplied variable-font ranges and defaults for weight, width, italic strength and optical size. It converts OpenType slant to the CSS angle scale by reversing and negating the endpoints and negating the default. Italic and slant remain separate, including when a font describes both. The conventions follow Microsoft's registered axes: [weight](https://learn.microsoft.com/en-us/typography/opentype/spec/dvaraxistag_wght), [width](https://learn.microsoft.com/en-us/typography/opentype/spec/dvaraxistag_wdth), [slant](https://learn.microsoft.com/en-us/typography/opentype/spec/dvaraxistag_slnt), [italic](https://learn.microsoft.com/en-us/typography/opentype/spec/dvaraxistag_ital) and [optical size](https://learn.microsoft.com/en-us/typography/opentype/spec/dvaraxistag_opsz).

Input is capped at 32 unique printable four-byte tags with finite ordered ranges and in-range defaults. Registered axes receive their documented bounds. Valid unknown axes are charged and omitted; their meaning is never guessed. The cumulative allowance is 8,192 axes. An invalid trailing entry or exhausted allowance leaves the original work count unchanged. Optical size stays in points; this helper makes no size or style choice.

The compiled stub failed **23 intended assertions among 49 cases** before implementation; GREEN passed 49. Eleven parent boundary additions expanded coverage to 60. Final parent **11/11 tests** passed, including **60 synthetic axis cases, 43 byte-table cases, 53 face metadata cases, 43 weight range cases and 50 strict Host-model font cases (249 data cases)** plus 6 JavaScript tests within 11. Typecheck passed. Independent review passed **5/5 fixtures and 249 data cases**. Counts overlap; tests and data cases are different units.

**Total confirmed findings: 0.** Three fixture setup/expectation corrections were made before execution and are not counted as behavioral failures or implementation findings.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-axis-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-axis-native.test.ts tests/user-raycast-svg-font-table-native.test.ts tests/user-raycast-svg-font-match-native.test.ts tests/user-raycast-svg-font-face-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-axis-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves four parent runs and 12 once-only wrapper/root/group observations, plus independent custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 639 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

The helper is not production-integrated. Synthetic metadata is not an actual font catalog or raw font parser. Universal Foundation fixtures execute only the host slice. Variable style selection/application, static metadata reconciliation, family matching, native metric provider, text/tspan/glyph rendering and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No actual font file, native font lookup, shaping, image decoding/drawing, pixels, GUI, module loading, product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the installed app is unchanged. The overall implementation continues.
