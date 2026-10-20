# Fixed Stroke Coverage Check Preparation

Source commit c2c587aa5a6ec3958117b58f5002b34034d458b8 prepares a nine-shape macOS drawing check. It compiles for arm64 and x86_64 with macOS 12 as the minimum version, passes TypeScript checking and skips by default. The native binary has not run; no bitmap contexts or pixels were exercised.

**Total confirmed findings: 1, fixed. Unresolved confirmed findings: 0.**

1. **P3 — Temporary folder setup could bypass cleanup.** In `tests/user-raycast-svg-stroke-coverage-native.test.ts`, renaming and changing permissions previously occurred outside the cleanup guard. Setup is now guarded and cleanup verifies the active directory identity. Static review B confirms the fix; compilation, the default skip and TypeScript checking pass. No setup-failure injection was run. If initial identity capture fails, the path is deliberately retained and reported.

The proposed check compares separate overlapping fills with independently joined polygons, checks both orientations and shared edges, and verifies an 8 × 8 reduction from raw binary samples. It also records ordinary antialiasing differences. These nine cases do not establish curved stroke geometry or rendering parity.

Native drawing is pending explicit user permission under the handoff’s separate native-effect gate. Earlier permission covered fixed path calculations. Product rendering and arcs admission remain unchanged, and the issue stays open.

Final compile-only command (under the bounded owner wrapper in the proof):

```sh
TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE=compile .stage/node-runtime/bin/node --test tests/user-raycast-svg-stroke-coverage-native.test.ts
```

Final typecheck: `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit` (exit 0). All owned compiler/wrapper processes and private folders retired. All three review references were applied.

Ledger: 682 pins, 37 unchanged requirements, 196 entries; all prior history and both false completion flags preserved. Machine proof: .beads/reports/2026-10-21-raycast-svg-stroke-coverage-preparation.json (982835 bytes; SHA-256 2a7b4587eec21c997e3a6729bc7d1b1d8fdb0d97a8bf569217f71ce30c8d7d8f); 75 embedded artifacts.
