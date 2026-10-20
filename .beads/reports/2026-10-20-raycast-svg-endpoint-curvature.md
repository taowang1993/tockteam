# SVG Endpoint Curvature Prerequisite

Source commit 5116855c2bbc8ed63415b51967d8c8cec8f9a3c7 adds a pure calculation for forward endpoint tangents and signed, width-normalized curvature. It is not connected to the renderer; active arcs joins still reject. The completed scope is the supplied-control prerequisite only.

**Total confirmed math-helper findings: 1, fixed. Unresolved math-helper findings: 0.**

1. **P2 — Exactly straight controls acquired a false bend.** In `src/user-raycast-menu-svg-stroke-endpoint.h`, crossing rounded unit tangents with control chords introduced curvature for exactly collinear controls. Tiny controls amplified it to the fallback threshold. Two new regressions failed before the correction. The final helper crosses original chords using separate binary exponents and FMA product residuals, then scales curvature by half-width without constructing overflowing raw curvature. Status: fixed; final 47 supplied cases pass in the parent and independent runs.

The helper handles lines, quadratic and cubic curves, reversed/reflected/scaled controls, closed curves, repeated endpoint controls, constants, invalid inputs, the exact bend threshold and subnormal values. Quadratic and cubic coefficients are 1/2 and 2/3. A zero endpoint derivative borrows its limiting nonzero control chord and uses zero join bend as an explicit policy. It does not claim a singular curve has zero differential curvature. The new code uses fixed-size storage and bounded control counts, with no I/O or added dependency.

The first fixture attempt failed to compile because macOS also defines Point; that setup failure is not RED. After its alias was fixed, 28 expected results were absent from the initial null stub. The first implementation passed 39 cases, then 45 with added boundaries. Parent review found the collinearity flaw: two new cases failed, then the corrected helper passed all 47. Type checking passed after the final change. All three review references were applied; the independent review ran its own fresh 47-case fixture.

Exact final parent commands (the selected-input environment is embedded in the proof):

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-stroke-endpoint-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-endpoint-corrected-20261020-a --test tests/user-raycast-svg-stroke-endpoint-native.test.ts
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-stroke-endpoint-native.test.ts","tsconfig.json","package.json","node_modules/typescript/lib/tsc.js"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-endpoint-corrected-noemit-20261020-a node_modules/typescript/bin/tsc --noEmit
```

The universal Foundation fixture compiled both Mac architectures and ran the local math/JSON reader. No font/image/path/drawing/pixel API, production module, GUI/browser, root build/stage, installed app, account or Keychain operation ran. The production bridge was not compiled again because no production consumer includes this new header. All owned verification processes stopped and private directories were identity-checked and removed by their owners. Saved identifiers were not re-probed.

Independent geometry review D also supports the proposed unclipped full corner under explicit historical-profile assumptions. It does not complete radius adjustment, clipping, numerical robustness, dash topology or native drawing acceptance. The existing bevel-base route remains rejected by the earlier strict witness. Complete active arcs joins, font policy/integration and the full handoff remain open.

All 668 prior source pins still match; the two new paths bring the ledger to 670. All 37 requirement rows and 181 earlier verification entries are retained; this prerequisite adds one verification entry. Both completion flags remain false. This changes no visible app behavior and needs no Electron restart.

Machine proof: .beads/reports/2026-10-20-raycast-svg-endpoint-curvature.json (417166 bytes, SHA-256 d4e1e418ad879d5b6b9be59c91c5a4228edba3754ec4792862ca73c57f38c847); 94 embedded artifacts.
