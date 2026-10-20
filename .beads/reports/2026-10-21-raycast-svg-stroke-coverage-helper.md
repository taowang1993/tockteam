# Bounded Native Stroke Coverage Helper

Source commit 94d54755232af3e3335cd203db4c82009daaffc0 adds a stroke coverage helper using the tested finer binary mask. It combines separate filled regions, averages once, and returns a retained 32px mask. It remains disconnected from product rendering.

**Total confirmed current findings: 0.**

A real native check failed with the missing-helper stub and passed after implementation. The helper matches all nine independent reference masks, including nine equivalent scale/flip/translation mappings. A single operand containing opposite contours correctly remains empty, preserving the distinction between holes within a path and union between separate paths.

Nineteen checks cover exact and insufficient work, surface and pixel budgets, callback refusal/throw, ignored null-path failures and invalid mappings. Returned image bytes remain valid after local contexts are released. The final focused suite passes 10 tests, including 437 existing pure-data rows and all 40 native path cases with 62 overlapping budget calls. Independent helper verification passes; TypeScript checking passes; the native test skips by default.

Both Mac architectures compile; arm64 runs. All owned processes and private folders retired. All three review references were applied. Native allocation and CPU costs remain partly opaque, and exact Quartz antialiasing is not promised.

Final focused selection uses the ten SVG geometry/coverage test files recorded in the proof, with `TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY=1` and `TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE=run`. Final typecheck: `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit` (exit 0).

Paint, Walker and Sink still do not call the helper or enable arcs. Curved component integration, clipping, paint/opacity and full product acceptance remain open. Ledger: 682 pins (two updated), 37 unchanged requirements, 198 entries; both completion flags remain false.

Machine proof: .beads/reports/2026-10-21-raycast-svg-stroke-coverage-helper.json (3842071 bytes; SHA-256 cf2b6f8a13b2bcb81c5c620299faf92f1b6378be0852277f75dd624ecace2848); 91 embedded artifacts.
