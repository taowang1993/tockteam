# SVG Font Metric Contexts

Source: 9f6d79c72344759aa8141f3ab376e0fdfa153438. The pure helper resolves computed font context with an explicit measurement callback. Font-size ex uses the parent font; geometry, stroke, dash and spacing ex use the newly computed requested family, size and weight. Inherited computed lengths stay fixed. Known x-height is reused only for the same requested font; zero size needs no lookup, and callbacks share a finite work counter.

[CSS Values4 font-relative lengths](https://www.w3.org/TR/css-values-4/#font-relative-lengths) defines the parent/current distinction, computed inheritance and metrics without shaping. The future provider must select the first available font and use the required0.5em fallback when a reliable x-height cannot be determined. This helper does not pick fonts or approximate their measurements; fixture responses are synthetic.

Clean stub RED compiled and failed30 intended behavior assertions. GREEN passed37 vectors; six boundary additions raised the font set to43. Independent A then found an avoidable query for zero-coefficient ex. Seven new cases produced six behavioral REDs; the corrected helper skips those queries, while a mixed zero/nonzero ex still measures once. Final parent checks passed **17/17 tests**, including **50 strict Host-model font vectors and58 existing presentation vectors (108 Foundation data vectors)** plus15 JavaScript tests within the passed count. Typecheck passed. The independent final all-three-reference review passed **2/2 fixtures and108 Foundation data vectors**. Counts overlap; tests and vectors are different units.

**Total confirmed findings: 1; fixed: 1; current: 0.**

1. **P2 — Zero ex values could be rejected by an unnecessary metric query.** Affected path: src/user-raycast-menu-svg-font.h. A valid zero geometry/style value could fail when the provider was unavailable or query work exhausted. Fixed by requiring a nonzero coefficient before lookup; six behavioral REDs,50-vector GREEN and final2/108 independent verification confirm the fix.

 The helper is not connected to production or included in the native bridge. Universal Foundation fixture compilation executes only the host slice. No native font/image lookup, shaping, decoding, drawing, pixels, GUI or module loading was executed.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-context-final-parent-focused-20261020-b --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-svg-font-values.test.ts tests/user-raycast-svg-style.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-context-final-parent-types-20261020-b node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof saves nine parent runs and27 once-only wrapper/root/group observations plus both independent runs' separate custody. The initial immutable A receipt misparsed vector counts as zero; original, intermediate and final corrected siblings are preserved with hashes. The correction used the existing43/58 log lines, without a rerun or repeated process probe. Fixture children belong solely to their cleanup helper; private roots are identity-checked before removal. No historical process was queried again. Individual text artifacts are at most1MiB and the whole proof is below4MiB; binaries are checksums only. All634 saved-source pins match,37 requirement IDs remain unique, and both completion flags remain false.

Native font selection and reliable-metric fallback, text/tspan layout/shaping/baselines/glyphs, resource/copy metric integration, special strokes, actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the old installed app is unchanged. The overall implementation continues.
