# SVG Corner Clipping Prerequisite

Source commit 1d4ed5ccf10154be593a31a78c3fdd0fa6d31faa adds a bounded calculation for cutting a complete curved corner against a line. It keeps every surviving curve interval, including separate pieces. This helper is not connected to drawing; active curved joins still reject.

**Total confirmed helper findings: 0. Unresolved confirmed helper findings: 0.**

The representation uses rational quadratic curves and subdivisions rather than many short straight lines. A reviewed winding proof allows discarded stretches to be replaced by connectors along the cut in traversal order. Overlapping connectors cancel correctly: the crescent test keeps both surviving pieces and leaves its gap empty. Input is limited to four connected edges with at most two curved edges; output uses24 fixed slots reserved before work. Invalid input or refused storage produces no result.

The constructor first failed16 valid-result cases with a null stub, then passed25. Clipping failed its missing admission and missing-result checks before implementation. Final checks pass25 constructor and38 clipping cases, including static curve controls, tangencies, shared vertices, coincident boundaries, opposite winding, separate pieces, extreme plane values, invalid inputs and denied admission. A known-circle/line oracle checks winding independently of the quadratic root solver. Parent corrected prepared test expectations and callback typing before the final checks.

All three review references were applied. The independent reviewer ran the same63 supplied cases fresh. Final TypeScript checking exited0. The Foundation fixture compiled both Mac architectures and ran only the local supplied-data JSON/math reader. No graphics/font/image/path/pixel API, production module, GUI/browser, root build/stage, installed app, account or Keychain operation ran. Each owner stopped its verification processes and removed its private directory; saved identifiers were not re-probed.

Exact final parent commands:

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-stroke-clip-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-stroke-clip-final-20261020-a --test tests/user-raycast-svg-stroke-clip-native.test.ts
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-stroke-clip-native.test.ts","tsconfig.json","package.json","node_modules/typescript/lib/tsc.js"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-stroke-clip-final-noemit-20261020-a node_modules/typescript/bin/tsc --noEmit
```

The numeric guards reject detected uncertainty. They are not a universal exact-predicate proof for every binary64 input. The winding theorem excludes points on the cut; native antialiasing and pixel parity remain unverified. Complete corner construction, historic profile/radius solving, base/cap/dash integration and public Walker/native renderer checks remain open. This source checkpoint changes no visible app behavior and needs no Electron restart.

All670 prior source pins,37 requirement rows and182 earlier verification entries are retained. The two new source paths bring the ledger to672 pins and this prerequisite adds one verification entry. Both completion flags remain false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-corner-clipping.json (469735 bytes; SHA-256 fd3c3dec22ae4c94a73e3b79ad908d2ba180333b5c5cdf57f5c628412e5ce2b5); 93 embedded artifacts.
