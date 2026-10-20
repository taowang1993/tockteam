# SVG Reference Arc Cuts

Source commit ea25daf47f8a00301cf9a11cb21abb189f4a3d7e cuts complete curved corners at their reference-arc length limit. The calculation preserves every surviving curve interval and removes the old bevel area when it falls outside the cut. It remains unconnected to drawing; active arcs still reject.

**Total confirmed findings: 0. Unresolved confirmed findings: 0.**

Three new valid-result cases failed before implementation. Final parent and fresh independent checks pass150 supplied-data cases:36 corner constructions,51 endpoint cases and63 existing constructor/clipping cases. Cases cover symmetric/asymmetric cuts, exact reversal, reflection, rotation, translation/scaling and the strict bevel-removal witness. They check independent known-circle controls, source order/radii, connected closure, clockwise area and curve samples against independently supplied clipping planes. TypeScript noEmit exits0. All three review references were applied.

Exact final parent commands:

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-stroke-join.h","src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-arcs-native.test.ts","tests/user-raycast-svg-stroke-endpoint-native.test.ts","tests/user-raycast-svg-stroke-clip-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-arcs-reference-final-20261020-a --test tests/user-raycast-svg-arcs-native.test.ts tests/user-raycast-svg-stroke-endpoint-native.test.ts tests/user-raycast-svg-stroke-clip-native.test.ts
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-arcs.h","tests/user-raycast-svg-arcs-native.test.ts","tsconfig.json","package.json","node_modules/typescript/lib/tsc.js"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-arcs-reference-noemit-20261020-a node_modules/typescript/bin/tsc --noEmit
```

The Foundation fixtures compile both Mac architectures and run supplied JSON/math only. No native graphics/font/image/path/pixel operation, production module load, GUI/browser, root build/stage, installed app, account or Keychain operation ran. Each owner stopped its processes and removed its private directory; saved identifiers were not re-probed. This source checkpoint changes no visible behavior and needs no Electron restart.

The numeric guards do not establish a universal binary64 error bound. Radius adjustment, full curved-join/native integration, pixel parity and whole-product/installed/human acceptance remain open. The ledger updates two arcs pins, retains the other672 pins,37 requirements and184 earlier verification entries, and keeps both completion flags false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-reference-cuts.json (366391 bytes; SHA-256 cfda1a5a9965901978fdae4d3a7f7a5de3f3bf3f1615fd0faef5c38a84469b00); 56 embedded artifacts.
