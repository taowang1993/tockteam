# Bounded SVG Stroke Drawing Commands

Source commit 7fa1592ec0ef17bb25146df8ef804686551bec76 prepares a complete, checked list of drawing commands before a caller can change a native path. Each minor arc becomes two bounded public-API arc commands, with explicit endpoint reconciliation. The planner remains unconnected to the renderer.

**Total confirmed findings: 0. Unresolved confirmed findings: 0.**

The planner validates a closed contour, preserves edge order and source radii, and checks the whole curve. It reserves the input scan first, then the exact command count before subdivision and storage. Its fixed capacity is98 commands for24 curved edges. Invalid geometry, unresolved tiny features and denied budgets return no partial plan. A shared bounds helper now serves both corner construction and this planner.

Final parent and fresh independent checks each pass221 supplied-data rows:41 emission rows (44 public prepare calls),66 corner rows (70 joined calls),51 endpoint cases and63 constructor/clip cases. They cover the exact capacity, clipped/retraced contours, reflected/translated circles, tiny and shallow curves, rotated tangent intersections outside the curve box, malformed inputs, and shared budget exhaustion. TypeScript noEmit exits0. All three review references were applied. The first implementation run exposed one swapped endpoint/tangent fixture expectation; parent corrected it before the final passes.

Exact final parent command:

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-stroke-emit.h","src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-stroke-join.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-geometry.h","tests/user-raycast-svg-stroke-emit-native.test.ts","tests/user-raycast-svg-arcs-native.test.ts","tests/user-raycast-svg-stroke-endpoint-native.test.ts","tests/user-raycast-svg-stroke-clip-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-stroke-emit-final-20261020-b --test tests/user-raycast-svg-stroke-emit-native.test.ts tests/user-raycast-svg-arcs-native.test.ts tests/user-raycast-svg-stroke-endpoint-native.test.ts tests/user-raycast-svg-stroke-clip-native.test.ts
```

The fixtures compile both Mac architectures and run supplied JSON/math only. No native graphics/font/image/path/pixel operation, production module load, GUI/browser, product build/stage or installed-app operation ran. Owners retired all launched process trees and removed private directories; saved identifiers were not re-probed. This source checkpoint changes no visible behavior and needs no Electron restart.

Native path generation, returned-element bounds and mapped reach, opacity union, segment-strip/cap/dash/Walker integration and pixel/installed/human acceptance remain open. The eventual public arc operation performs its own curve conversion, so this proof makes no exact native-curve or pixel claim. See the [Apple public API](https://developer.apple.com/documentation/coregraphics/cgpathaddarctopoint).

The ledger adds two source pins and updates two existing pins;672 other pins,37 requirements and188 earlier verification entries remain intact. Both completion flags stay false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-stroke-emission.json (466664 bytes; SHA-256 bd6b42d36fc6a4eee90fa03e4d2924f7135b8f1b3c94d8ed5d90e5d86375ea7e); 81 embedded artifacts.
