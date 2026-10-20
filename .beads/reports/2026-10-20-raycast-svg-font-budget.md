# Shared SVG Font Metadata Allowance

Source: b0878b4dfac9c6bce19733630ad7e2d2d2120353. A font provider can reserve metadata work from the existing combined resource/node allowance. The pure metric resolver remains unchanged. The renderer charges one query unit before calling the provider, then checks every nested reservation against the current node limit. Successful work stays charged if the provider fails or its measurement is invalid.

Each synchronous request owns one temporary lease. Reservation callbacks hold only weak references, so saved copies fail after the request returns, after Resources is destroyed and during a later request. Any failed reservation stays failed for the rest of that request. The renderer rejects the measurement even when a provider ignores the failure. A zero-unit check succeeds at the exact limit until a reservation fails; afterward zero fails too. No new budget service or serialized authority is introduced.

The compiled stub failed **11 intended assertions among 216 walk cases** before implementation; GREEN passed 216. Six parent additions expanded the walk fixture to 222. Final parent **12/12 tests** passed, with **404 Host-model cases and 11 synthetic RGBA arrays (415 data cases)** plus 6 JavaScript tests within 12. The Host breakdown is 222 walk, 50 font, 42 gradient, 34 clip, 29 mask and 27 image placement cases. Typecheck passed. Independent review passed **3/3 fixtures and 314 Host-model cases**. Counts overlap; tests and data cases are different units.

The complete production bridge compiled for arm64 and x86_64: **731,600 bytes**, SHA-256 **88a8032f5e5a09fa068030cf19542ab4db7d84980c341887e6bc68a9fbc464ff**. It was never loaded or constructed. Its private temporary root was identity-checked and removed.

**Total confirmed findings: 0.** Design and final review applied all three required review perspectives.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-budget-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-clip-native.test.ts tests/user-raycast-svg-mask-native.test.ts tests/user-raycast-svg-image-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-budget-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-budget-parent-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
```

The proof preserves five parent runs and 15 once-only wrapper/root/group observations, plus independent custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 642 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

The hook is in production renderer source, but no native font provider is connected. First-party fakes do not prove real font lookup or drawing. Universal fixtures execute only the host slice. Native catalog matching, metadata/style application, metric provider, text/tspan/glyph rendering and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No actual font file or font lookup, shaping, image decoding/drawing, pixels, GUI, module loading, product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the installed app is unchanged. The overall implementation continues.
