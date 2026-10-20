# Endpoint-Preserving Native SVG Curves

Source commit 4a6577a45466e855ec49613fa6f0c00f0bd18880 replaces native arc conversion in the prepared curved-stroke helper with explicit cubic controls. Stored endpoints now match exactly, removing the tiny return lines observed in the fixed-shape test. The helper remains disconnected from product rendering.

**Total confirmed current review findings: 0.**

A genuine fixed-path native assertion failed before the change and passed afterward. Final parent and independent runs each pass9 tests:437 supplied pure-data rows,40 fixed macOS path cases and62 overlapping work-boundary calls. Both Mac architectures compile; arm64 runs. Final focused noEmit passes. All owned processes and private test folders retired.

Independent control oracles cover both turn directions,45-degree pieces, reflection, translation, repeated circles and extreme admitted radii. Original endpoints, command layout and work reservations remain. Two fixture-preparation errors (oracle indexes and a TypeScript annotation) were corrected and preserved in the machine proof; they are separate from the genuine native RED.

The remaining gate is safe combination of overlapping stroke pieces. Negative areas and endpoint equality on this corpus do not prove general winding or visual parity. Paint, Walker and Sink still do not enable arcs. Pixels, installed/Desktop behavior and full compatibility acceptance remain open.

Exact final focused test selection (executed under the bounded wrapper recorded in the proof):

```sh
TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY=1 .stage/node-runtime/bin/node --test \
  --test-concurrency=4 \
  tests/user-raycast-svg-outline-bounds-native.test.ts \
  tests/user-raycast-svg-stroke-union-native.test.ts \
  tests/user-raycast-svg-stroke-stream-native.test.ts \
  tests/user-raycast-svg-stroke-cap-native.test.ts \
  tests/user-raycast-svg-stroke-emit-native.test.ts \
  tests/user-raycast-svg-arcs-native.test.ts \
  tests/user-raycast-svg-stroke-endpoint-native.test.ts \
  tests/user-raycast-svg-stroke-clip-native.test.ts \
  tests/user-raycast-svg-curved-outline-native.test.ts
```

All three review references were applied. Ledger:681 source pins (4 updated),37 unchanged requirements,195 verification entries; both completion flags remain false. Machine proof: .beads/reports/2026-10-21-raycast-svg-endpoint-cubics.json (5911323 bytes; SHA-256 3f71eb8987e116b7bfd362eb78fe2f707c465f602ece9e2ec520329c677e050b); 119 embedded artifacts.
