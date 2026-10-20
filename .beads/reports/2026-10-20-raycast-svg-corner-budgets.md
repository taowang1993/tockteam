# Shared SVG Corner Budgets

Test commit 6e7f63ed7358d27e687ddf864bafb755aeff0729 verifies that repeated corner calculations consume a shared work budget and stop when it runs out. It adds three existing-behavior cases; product headers and drawing admission are unchanged. No new behavioral RED is claimed.

**Total confirmed findings:1. Findings introduced by this test-only change:0. Unresolved separate helper findings:1.**

1. **P2 — Stored controls do not bound the whole curved corner.** Affected path: src/user-raycast-menu-svg-stroke-arcs.h. Checking homogeneous controls against1e9 does not bound the rational curve locus. A round semicircle can reach x1.25e9 while stored control x coordinates stay within1e9. Separately confirmed by source/math review; new public regression and analytic whole-curve bound fix pending in tockteam-qwzg.8.14.13.6.20.3.5. Active renderer still rejects arcs.

The parent focused check passes55 arcs input rows. A fresh independent three-fixture check passes169 input rows (55 arcs,51 endpoint,25 curve constructors,38 clip cases), including59 actual joined calls. The three new rows verify55/56-unit boundaries, admission and returned-geometry sequences, preserved unused credit, no replenishment, and the final exact-capacity shape. Counts overlap and are not additive. TypeScript noEmit exits0. All three review references were applied.

Exact parent commands:

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-stroke-join.h","src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-arcs-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-arcs-budget-coverage-20261020-a --test tests/user-raycast-svg-arcs-native.test.ts
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-arcs.h","tests/user-raycast-svg-arcs-native.test.ts","tsconfig.json","package.json","node_modules/typescript/lib/tsc.js"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-arcs-budget-noemit-20261020-a node_modules/typescript/bin/tsc --noEmit
```

The Foundation fixtures compile both Mac architectures and run supplied JSON/math only. No native graphics/font/image/path/pixel operation, production module load, GUI/browser, root build/stage, installed app, account or Keychain operation ran. Each owner stopped its processes and removed its private directory; saved identifiers were not re-probed. This test-only checkpoint changes no visible behavior and needs no Electron restart.

The construction parent remains open for the whole-curve bounds fix. Production traversal budgeting, reach/emission/native integration, pixel parity and full-product/installed/human acceptance remain open. The ledger updates one fixture pin, retains673 others,37 requirements and186 earlier verification entries, and keeps both completion flags false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-corner-budgets.json (328185 bytes; SHA-256 f65e2bb9c5bb0d9c289953699683434494fc7d6b78cbb8a15ca762a47789c0d5); 39 embedded artifacts.
