# Native Curved Stroke Checks

Source commit 8ca60295002854c94684caca3304309c7b46e21a adds an opt-in background test for the prepared curved-stroke helper. The approved native checks pass on 40 fixed shapes, independently repeated once. No production behavior changes.

**Total confirmed findings: 0. Unresolved confirmed findings: 0.**

The test inspects the actual paths macOS produces, including extra lines and cubic controls from arc conversion. It verifies isolated strips, caps, curved corners, dash fragments, raw/mapped bounds, combined-path counts and failure cleanup. 31 exact work-limit checks succeed and 31 checks with one unit less fail safely; these are repeated calls within the 40 cases. All 51 supplied supplement contours have negative signed area, and five rows check independent geometric areas.

Both Mac architectures compile; arm64 executes. The current source passes noEmit. The native fixture skips without its explicit opt-in flag. All owned processes and private folders were cleaned up.

The remaining geometry gate is open: negative area on fixed shapes does not prove that every generated contour is simple or has one winding direction everywhere. Paint, Walker and Sink still do not enable the helper. Pixel rendering, installed/UI proof and full compatibility acceptance remain open.

Exact focused verification command (run under the bounded wrapper in the machine proof):

```sh
TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY=1 .stage/node-runtime/bin/node --test tests/user-raycast-svg-curved-outline-native.test.ts
```

All three review references were applied. The new test adds one ledger pin (681 total) and one verification entry (194 total), preserving all 37 requirements, all 193 earlier entries and both false completion flags. No failing native product behavior was observed; no behavioral RED is claimed.

Machine proof: .beads/reports/2026-10-20-raycast-svg-curved-outline-native.json (5730294 bytes; SHA-256 09ebfc4002efb9dc4d0926df53ce9c0d2cf667b8b0a22591227de765220051ca); 130 embedded artifacts.
