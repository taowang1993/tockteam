# Returned SVG Outline Bounds

Source commit f153bfdd3acf736cc3e0687a7ecd0955ea4e3fb0 checks every returned outline control point and endpoint before the existing combined outline is filled. It checks raw coordinates and transformed coordinates, rejects malformed path order, and stops app-owned inspection after a failed check or exhausted budget.

**Total confirmed findings: 0. Unresolved confirmed findings: 0.**

The callback charges each input before reading it. The existing winding counter records that admitted element without a second charge. The caller rejects invalid mapping before traversal and rejects failed results before extra outline copies or filling.

The functional first check failed before the guard and passed after the minimal change. The expanded check then exposed four missing mapping/topology checks and passed after implementation. Final verification covers 62 synthetic records, including every curve-control position and pointer-read ordering after rejection. The unchanged union checks pass 31 rows and 90 algebraic winding witnesses.

Parent and fresh independent verification each pass all 436 supplied-data rows across eight fixtures. TypeScript noEmit and universal production-bridge compilation pass. All three review references were applied; there are no confirmed findings. Repeated-run counts are not additive.

Exact final parent command:

```sh
RAYCAST_SELECTED_INPUTS='["src/user-raycast-menu-svg-draw.h","src/user-raycast-menu-svg-stroke-union.h","src/user-raycast-menu-svg-walk.h","src/user-raycast-menu-svg-layout.h","src/user-raycast-menu-svg-geometry.h","src/user-raycast-menu-svg-font-native.h","src/user-raycast-menu-svg-stroke-stream.h","src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-stroke-emit.h","src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-stroke-join.h","tests/user-raycast-svg-outline-bounds-native.test.ts","tests/user-raycast-svg-stroke-union-native.test.ts","tests/user-raycast-svg-stroke-stream-native.test.ts","tests/user-raycast-svg-stroke-cap-native.test.ts","tests/user-raycast-svg-stroke-emit-native.test.ts","tests/user-raycast-svg-arcs-native.test.ts","tests/user-raycast-svg-stroke-endpoint-native.test.ts","tests/user-raycast-svg-stroke-clip-native.test.ts","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs"]' /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-outline-bounds-final-20261020-b --test --test-concurrency=4 tests/user-raycast-svg-outline-bounds-native.test.ts tests/user-raycast-svg-stroke-union-native.test.ts tests/user-raycast-svg-stroke-stream-native.test.ts tests/user-raycast-svg-stroke-cap-native.test.ts tests/user-raycast-svg-stroke-emit-native.test.ts tests/user-raycast-svg-arcs-native.test.ts tests/user-raycast-svg-stroke-endpoint-native.test.ts tests/user-raycast-svg-stroke-clip-native.test.ts
```

The fixture calls the counter on supplied stack records only. It never creates or draws a native path, looks up a font, decodes an image, loads the production module or opens a window. The compiled bridge was deleted without loading. All launched process trees and private directories were retired by their owners.

The public API supplies each non-null point array according to its element type; its backing allocation length cannot be independently measured. Native path generation and traversal remain opaque, and traversal continues after the callback latches. Native output, pixels, curved-stroke application, Paint/Walker admission and installed/human acceptance remain open.

The ledger updates two existing header pins, adds one test pin, preserves all 37 requirements and 191 earlier verification entries, and keeps both completion flags false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-outline-bounds.json (976690 bytes; SHA-256 578ccfd15a5c51e58e0a9559e9ae32f281d71cf8a310f1ca91196d4a9b4f9f9f); 118 embedded artifacts.
