# Tiny Harness Lifecycle Green Launch Review

## Scope And Decision

**GO for one frozen Green attempt only**, after the exact source/runtime preflight and all nine checksum checks pass. Run the unchanged lifecycle test once against the reviewed candidate module using the Green-only freezer and the stated clean Node profile. Do not retry automatically. This does not approve an actual harness setup or comparison run.

Reviewed pins:

- Candidate `work/saved-menu-comparison-tiny-harness.mjs` — SHA-256 `cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2`.
- Test `work/saved-menu-comparison-tiny-harness-lifecycle.test.mjs` — SHA-256 `ef3d8452e5ba7a6cabd49fdc2b9a9586f31a5adb0eefe10453c9c22a0160724e`.
- Contract `work/saved-menu-comparison-tiny-harness-lifecycle-contract.md` — SHA-256 `82e6f339bd1550119cb7d77e96b2b5cf23f87f3d229cc3343348fd54989af8ce`.
- Green freezer `work/freeze-saved-menu-comparison-tiny-harness-lifecycle-green-proof.mjs` — SHA-256 `96c71be89115f511bf95d18120eb990cfdf8d783493e15bc455e8c2fa957b05f`.

This is a read-only source and saved-evidence review. I did not execute or import the module, test, or freezer.

## Findings

1. **[P2] Baseline setup/dispose race — corrected in the candidate; Green verification pending.** The saved RED used the prior `1ae26649` source and failed only at the intended first-dispose oracle: disposal fulfilled, restored and removed the fake root while setup remained pending. The final fake cleanup and setup-error identity checks had already passed (`cycle-01-red.noindex/exec-result.json`, chunk `3a4d56`, exit 1; postflight `c72d87`, exit 0). The candidate wraps `setup`, `runParity`, and `runCase` in one `withWork` guard and makes `dispose()` reject before changing disposal state or touching cleanup when work is active (`work/saved-menu-comparison-tiny-harness.mjs:60–64,105–107,172–189`). The `finally` clears the guard without catching or replacing the operation’s rejection. The unchanged test holds the first module-load Promise, checks the refusal and unchanged fake map, rejects the gate with a sentinel error, verifies that exact setup rejection, then confirms cleanup succeeds after setup settles. This is a focused fix for the reproduced private-module behavior; the candidate’s Green execution remains pending.

2. **[P2] Historical fixture-root prefix mismatch — fixed before execution.** The earlier module draft used a basename rejected by the fixture helper/witness; the current candidate uses the required `tockteam-user-raycast-roster-<uuid>.noindex` name (`:43`). No runtime failure is attributed to that unexecuted draft.

3. **[P3] Historical fake `readdirSync` callback binding — fixed before execution.** An earlier test draft passed `basename` directly to `map`, which also passes the numeric index as `basename`’s optional suffix. The reviewed test uses `.map(path => basename(path))` (`work/saved-menu-comparison-tiny-harness-lifecycle.test.mjs:95–99`). That draft was not run.

**Counts:** 0 identified defects in the current candidate/test/freezer; 1 reproduced historical private-module P2 now corrected in source and awaiting this Green check; 1 historical private-tooling P2 and 1 test-fixture P3 corrected before execution; 0 product findings.

## Test And Freeze Assessment

The test still reads the frozen module as text, removes its exact ten static imports, replaces all five exact dynamic imports with injected loader calls, and rejects any remaining import/export tokens before evaluating the body. Its filesystem is an in-memory `Map`; unexpected filesystem, witness, harness, emitter, or loader calls throw. Real filesystem use is limited to reading the pinned source text. The held Promise is rejected only after the first disposal observation, and the test then performs final fake cleanup before asserting the first-dispose result. The real RED record confirms this ordering produced one behavior failure and zero fixture-setup failures.

The candidate diff is limited to the shared `withWork` wrapper, its use around the three asynchronous work methods, the early `workActive` refusal in `dispose()`, and reporting the active flag in `snapshot()`. Setting the flag before invoking work and clearing it in `finally` covers awaited imports and preserves the original rejection. The disposal guard runs before `disposeAttempted` is set, so the later cleanup call after setup settles remains available. This is a small, direct state guard rather than separate setup/parity/case locks.

The Green freezer is a copy-and-pin step and is not itself the test runner. Its diff from the RED freezer is limited to the Green-only root-name pattern and the review/self filenames. It pins the candidate, unchanged test, helper, prior source review, contract, this review, runtime, external helper, repository state, and copied-file identities. The prescribed launch still needs the exact staged Node, `env -i` with the original `HOME`, and successful external preflight before invoking the one test selector.

## Limits

The Green result, if it passes, establishes only that this private module refuses disposal while one injected asynchronous operation is active and remains cleanable after that operation settles. It does not verify the actual public catalog/harness imports, package admission, real filesystem mutation hooks, fixture cleanup under runtime faults, child IPC, controller cleanup, native addon, host clock or resources, benchmark timing, or full-goal acceptance. The `color` and `fast-xml-parser` package edges remain admission work before any actual harness run.

All three review references were applied: code simplification, security and hardening, and performance optimization. No performance claim is made, and no test or freezer was executed during this review.
