# Explicit Font Weight Conventions

Source: bbe0d74dbe61a4f2d6a98cd7c859b57cbfe43f56. Modern OpenType and legacy Apple font tables use different weight scales. The new scalar conversion requires an explicit convention: modern integer weights from 1 to 1,000 remain unchanged, including 1 to 9; legacy labels map to CSS weights. In particular, legacy 5 means normal and maps to 400. Semi-light maps to 350 as this implementation policy midpoint between light and normal. See the [Apple legacy labels](https://developer.apple.com/fonts/TrueType-Reference-Manual/RM06/Chap6OS2.html) and [modern OpenType scale](https://learn.microsoft.com/en-us/typography/opentype/spec/os2#usweightclass).

The helper rejects fractions, nonfinite values, out-of-range classes and invalid convention values. The raw table reader keeps its existing behavior and returns the declared bytes unchanged. This does not detect a font's convention from a small number; that decision remains with the native adapter. Variable-axis weights keep their separate existing range handling.

The compiled nil stub failed **22 valid-scalar assertions among 35 scalar and 43 raw cases**. Implementation passed all 78. Five parent edges expanded the fixture to **40 scalar and 43 raw cases**. The broader run passed **16 tests and 626 data cases**, plus 6 JavaScript tests within 16. Typecheck then caught an unsafe cast in the test observer. Union result types and explicit guards corrected it. The fresh final run passed **4 tests and 254 data cases**, and typecheck passed. Independent review also passed **4 tests and 254 cases**. Counts overlap.

**Total confirmed findings: 0.** All three review references were applied. The observer typing correction is a fixture setup correction, not a product finding.

Final commands through the bounded selected-input runner:

~~~sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-convention-final-parent-focused-20261020-b --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-table-native.test.ts tests/user-raycast-svg-font-style-native.test.ts tests/user-raycast-svg-font-match-native.test.ts tests/user-raycast-svg-font-face-native.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-convention-final-parent-types-20261020-b node_modules/typescript/bin/tsc --noEmit --pretty false
~~~

Six parent runs preserve 18 once-only wrapper/root/group observations, plus independent custody. Fixture compilers/readers belong solely to runOwned and private roots were identity-checked before removal. No historical process was queried again. Text artifacts are capped at 1 MiB each and the proof is below 4 MiB; binary content is checksum-only. All 648 source pins match, 37 requirement IDs remain unique, and both completion flags remain false.

This conversion is not connected to production. No actual font file, font lookup, shaping, drawing, pixels, GUI, native module loading, product build/stage or installed/profile change occurred. Universal fixtures execute only the host slice. Native adapter/convention detection/style application, text/tspan/glyphs and native/GUI/Electron/signed/installed/human/full acceptance remain open. Restart Electron after a later approved build/install; the installed app is unchanged.
