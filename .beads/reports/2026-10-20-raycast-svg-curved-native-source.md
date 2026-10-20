# Native Curved Stroke Preparation

Source commit c3a86cfc590fcb351c5390067ae9b17f0c2ff533 prepares an uncalled native helper that builds isolated stroke strips and complete curved corner/cap outlines. It validates the actual returned base, supplement and combined paths before releasing ownership. Paint, Walker and Sink remain unchanged; curved joins remain disabled.

**Total confirmed findings: 0. Unresolved confirmed findings: 0.**

The shared budget admits each input and output step. The union uses actual native element counts and the existing winding bound, then validates the combined path. Failure discards all private paths; an empty successful path stays distinct from failure.

The 436 existing supplied-data checks and noEmit pass. The production bridge compiles for both Mac architectures. A separate forced-body compilation also passes, independently repeated once, producing a 160,320-byte universal bundle with the expected helper and platform symbols. Every compiled artifact was deleted without loading or executing it.

**The new native helper has not run. Behavioral RED/GREEN remains unverified.** Existing data checks do not exercise it. The actual native conversion must still establish simple, consistently oriented supplement contours before the winding-based union can be enabled. Native allocation/time, dash topology, pixels and installed/human acceptance remain open.

Exact parent forced-body compile-only command:

```sh
RAYCAST_SELECTED_INPUTS='["/tmp/tockteam-raycast-curved-body-compile-only-20261020-a.mjs","scripts/user-raycast-applications-build.mjs","scripts/trusted-raycast-process.mjs","src/user-raycast-menu-svg-draw.h","src/user-raycast-menu-svg-stroke-union.h","src/user-raycast-menu-svg-walk.h","src/user-raycast-menu-svg-layout.h","src/user-raycast-menu-svg-geometry.h","src/user-raycast-menu-svg-stroke-stream.h","src/user-raycast-menu-svg-stroke-emit.h","src/user-raycast-menu-svg-stroke-arcs.h","src/user-raycast-menu-svg-stroke-clip.h","src/user-raycast-menu-svg-stroke-endpoint.h","src/user-raycast-menu-svg-stroke-join.h","src/user-raycast-menu-svg-paint.h","src/user-raycast-menu-svg-stroke-space.h"]' /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/raycast-svg-bounded-data-check-20261020-a.mjs raycast-svg-curved-native-body-20261020-a /tmp/tockteam-raycast-curved-body-compile-only-20261020-a.mjs
```

All three review references were applied. All launched process groups and private directories were retired by their owners, with no re-probing of saved identifiers. The ledger updates one existing source pin, preserves all 680 pins, 37 requirements and 192 earlier verification entries, and keeps both completion flags false.

Machine proof: .beads/reports/2026-10-20-raycast-svg-curved-native-source.json (380985 bytes; SHA-256 e3ddbe751650babf71daa3ae3735547f6973f1544283ecdef2ce3a78ef62d5d4); 59 embedded artifacts. The external SDK header is metadata-only.
