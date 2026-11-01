# Saved Menu Comparison IPC Owner Refusal Result Review

## Result and Scope

**Current findings: 0. Product findings: 0.** The owner-refusal test completed once: execution chunk `b37c11`, exit 0, one test passed, with no failures, skips, cancellations, todos, or warnings. The freeze result was chunk `efefad`, exit 0; external preflight was `b480a9`, exit 0; source postflight was `895006`, exit 0. The saved returns contain no live session handles. I read the saved records and current sources without rerunning or importing code and did not query any process.

The test exercised the expected refusal: the parent writer was called once and raised the original owner-mismatch `AssertionError`; no checkpoint ACK or continued message was sent. The parent drain rejected with that same error object. The child observed the parent stop, completed its single progress callback and control callback, and exited with code 7 without a signal. The actor record shows a real close, no forced stop, retired stop/release callbacks, removed owned listeners, and fulfilled cleanup requirements; the parent drain is correctly rejected as part of the refusal outcome. The prior fixture receipt still matched after the attempt, with no extra fixture mutations. The known 72-byte fixture was then removed against that receipt, and the separate private TMP was empty and absent.

The source postflight confirms the 24 pinned source originals and copies, runtime, external fixture helper, ledger, and clean repository state, plus both expected directory absences. The frozen manifest records the source head and runtime pins, the owner-refusal-only selector, and `fullGoalComplete: false`. This is one successful failure-path characterization of existing behavior, not a new RED/GREEN cycle or a product fix.

## Reviewed Source Pins

- Owner-refusal test `work/saved-menu-comparison-ipc-owner-refusal.test.mjs`: SHA-256 `59060d0b9a87e9fccba3e528f3db39303978c8cb4ba7e92f74bfb3bcdb08bcf9`.
- Contract `work/saved-menu-comparison-ipc-owner-refusal-contract.md`: `c08f109711578d54ef13d67f04094cf94113fb1583989e219ccc34dd6005163c`.
- Freezer `work/freeze-saved-menu-comparison-ipc-owner-refusal-proof.mjs`: `b40daf7d3635b1ce791ed1be60365e9556bd3cc65d19172ceb9999c342f7fd48`.
- Adapted child `work/saved-menu-comparison-ipc-child.mjs`: `7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d`.
- Actor fixture `work/saved-menu-comparison-ipc-fixture.mjs`: `4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6`.
- Parent fixture `work/saved-menu-worker-progress-ipc-fixture.mjs`: `80d4b97284a45e1924ef0c4cd39c1e2eb70b16cf98a9a65e99f5172df3145223`.
- Parent port `work/saved-menu-worker-progress-parent-port.mjs`: `3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74`.
- Writer and protocol: `work/saved-menu-snapshot-progress-writer.mjs` (`438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`) and `work/saved-menu-worker-progress.mjs` (`0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5`).

All three review perspectives were applied: code simplification, security and hardening, and performance optimization.

## Historical Finding — Fixed

1. **[P2, private IPC fixture] A remembered readiness fault could previously be followed by release.** The controlled injected-port regression reproduced release after a recorded fault (`152b08`, exit 1); the pre-release guard made the same check pass (`0a28a4`, exit 0). The corrected helper is part of the frozen source set. This fixed private test-infrastructure issue is not a product finding.

## Evidence Limits

The positive nine-case test and old generic IPC test were not rerun. This run covers only the `owner-changed` refusal before a checkpoint ACK. It does not establish actual comparison-harness or parity behavior, controller restoration, resource or clock sampling, native-addon behavior, performance, full-size-fixture handling, independent assessment controls, or full-goal acceptance. The owner replacement and all cleanup refer only to the newly created fixture and private TMP; no old actor or process state is evidence here.

The saved execution and postflight returns support these reported outcomes. Checksums and frozen copies establish byte consistency, but do not by themselves authenticate tool-return origin, establish present filesystem custody, or grant cleanup authority.
