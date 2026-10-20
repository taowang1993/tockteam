# SVG Font Contexts in Resource Geometry

Source: 20c652a5b7509ab42faf5b2dc5682983b1328fe6. The existing SVG walk now carries measured font context through shapes, image placement, layout, gradients, clips, masks, object bounds and copied definitions. Font-size ex uses the parent font; other ex lengths use the current font. Definitions inherit their own font context, including copied instances. Computed inherited lengths stay fixed. Geometry-only paths ignore stroke/dash/spacing before considering font queries, and zero ex requires no query.

Each needed synthetic query charges the shared resource budget before its callback, with the remaining scene-node allowance checked dynamically. A separate 8,192-query counter also applies. Resource caches preserve known measurements; Resources cannot be copied or moved because its owned callback captures its identity. The production default provider remains empty: this checkpoint connects context plumbing without performing native font lookup.

Initial run a failed Host-model setup and is not behavioral RED. After correcting three fixture expectations/admission inputs, run b compiled the ignored-provider stubs and failed all 12 intended behavior assertions. GREEN passed 194 cases, then eight additional definition/cache/budget/provider cases passed 202 (162 existing + 40 new). Final parent **27/27 tests** passed, including **524 Host-model vectors, 58 presentation vectors and 11 synthetic RGBA arrays (593 data cases)**, with 15 JavaScript tests within the passed count. Typecheck passed. Universal production bridge compilation passed for arm64/x86_64 without loading it. Independent review passed **3/3 fresh fixtures and 294 Host-model vectors**; its receipt is embedded in the proof. Counts overlap; tests and data vectors are different units.

**Total confirmed findings: 0.** No unresolved source finding was confirmed in this finite checkpoint.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-geometry-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-mask-native.test.ts tests/user-raycast-svg-clip-native.test.ts tests/user-raycast-svg-container-native.test.ts tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-image-native.test.ts tests/user-raycast-svg-layout-native.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-bounds-native.test.ts tests/user-raycast-svg-work-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-svg-font-values.test.ts tests/user-raycast-svg-style.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-geometry-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-geometry-parent-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
```

The proof preserves seven parent runs and 21 once-only wrapper/root/group observations, plus the independent run's separate custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 634 ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

Native font selection and reliable x-height/fallback, text/tspan layout/shaping/baselines/glyphs, special strokes and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No native font/image query, shaping, decoder/draw, pixels, GUI or module loading occurred. No product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the old installed app is unchanged. The overall implementation continues.
