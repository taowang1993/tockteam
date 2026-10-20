# Whole Curved Corner Bounds

Source commit 3d172e095dfae0015f97b7773ec9398eb620f81d checks that the entire calculated corner stays within the shared coordinate limit. Stored homogeneous controls alone did not guarantee that. The calculation remains unconnected to drawing; active arcs still reject.

**Total confirmed findings:1. Unresolved confirmed findings:0.**

1. **P2 — Curves could extend beyond the checked controls.** Affected path: src/user-raycast-menu-svg-stroke-arcs.h. A round corner could exceed the1e9 coordinate limit while all stored homogeneous controls passed. The public semicircle witness at x7.5e8,width1e9 reaches x1.25e9. Fixed with analytic whole-curve inequality checks and parent/independent supplied-data verification; no active renderer admission was involved.

The fix compares the signed coordinate numerator with the positive conic denominator analytically. It checks the whole quadratic rather than sample points or flattened lines. The existing finite/control checks remain, and both checks use the same unchanged1e9 limit.

The four axis regressions failed before the fix. Final parent and fresh independent checks pass180 supplied-data rows:66 corner rows (70 joined calls),51 endpoint cases,25 curve constructors and38 clip cases. They include valid exact tangency, extrema away from the parameter midpoint, reflection/rotation and a one-unit overshoot. Parent corrected a fixture tolerance for large rotated coordinates before the final pass. TypeScript noEmit exits0. All three review references were applied.

Exact final parent commands:

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-stroke-join.h","src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-arcs-native.test.ts","tests/user-raycast-svg-stroke-endpoint-native.test.ts","tests/user-raycast-svg-stroke-clip-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-arcs-bounds-final-20261020-b --test tests/user-raycast-svg-arcs-native.test.ts tests/user-raycast-svg-stroke-endpoint-native.test.ts tests/user-raycast-svg-stroke-clip-native.test.ts
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-arcs-native.test.ts","tsconfig.json","package.json","node_modules/typescript/lib/tsc.js"]' .stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-arcs-bounds-noemit-20261020-b node_modules/typescript/bin/tsc --noEmit
```

The Foundation fixtures compile both Mac architectures and run supplied JSON/math only. No native graphics/font/image/path/pixel operation, production module load, GUI/browser, root build/stage, installed app, account or Keychain operation ran. Each owner stopped its processes and removed its private directory; saved identifiers were not re-probed. This source checkpoint changes no visible behavior and needs no Electron restart.

The mathematical condition applies to exact coefficients; finite-precision arithmetic is not a universal exact-predicate proof. Native emission, reach and production traversal accounting, base/cap/dash/walker integration, pixel parity and whole-product/installed/human acceptance remain open. The ledger updates three pins, retains671 others,37 requirements and187 earlier verification entries, and keeps both completion flags false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-whole-curve-bounds.json (410136 bytes; SHA-256 bce60279e1d6a9a62b9de0814981d6b2510b2e238123a15ee591de6a5e39c6d6); 64 embedded artifacts.
