# Tiny Harness Lifecycle Controlled Launch Review

## Scope And Decision

**GO for one controlled fake-port RED attempt only**, after the freezer has verified the exact source/runtime pins and the prescribed clean launch environment. This permits the single `saved-menu-comparison-tiny-harness-lifecycle.test.mjs` selector; it does not permit importing or running the actual tiny harness, a public setup, or any comparison worker.

Reviewed inputs:

- `work/saved-menu-comparison-tiny-harness.mjs` — SHA-256 `1ae26649aef9808c584a02ee4d7429f4ee591c0c54c3e8cb48278bd1bd83f517`.
- `work/saved-menu-comparison-tiny-harness-lifecycle.test.mjs` — SHA-256 `ef3d8452e5ba7a6cabd49fdc2b9a9586f31a5adb0eefe10453c9c22a0160724e`.
- `work/saved-menu-comparison-tiny-harness-lifecycle-contract.md` — SHA-256 `82e6f339bd1550119cb7d77e96b2b5cf23f87f3d229cc3343348fd54989af8ce`.
- `work/freeze-saved-menu-comparison-tiny-harness-lifecycle-proof.mjs` — SHA-256 `c0698d86e779c8474175fb0c3548c90e6e26963bfcc5f2a36ecec018c02f391c`.

This was a read-only source review. I did not execute the test, freezer, module, or any process.

## Findings

1. **[P2] Disposal can restore hooks and remove the root while setup is pending — open in the module under test, not a blocker for this isolated RED.** `setup()` pauses at awaited dynamic imports at lines 109–111 and 145–146, but `dispose()` has no setup-settlement guard before draining/restoring the witness and removing the current receipt (`work/saved-menu-comparison-tiny-harness.mjs:176–213`). If setup later resumes, it can construct and patch the harness/catalog after disposal has already marked the fixture disposed. The controlled test specifically holds the first catalog import, calls `dispose()`, then rejects the import gate and checks the first disposal outcome. Because this run injects an in-memory filesystem, fake witness, and one held Promise, it can safely characterize the open lifecycle defect. This remains a blocker for any actual setup or harness run.

2. **[P2] Historical fixture-root prefix mismatch — fixed before execution.** The preserved module draft used `tiny-harness-<uuid>.noindex`, which does not satisfy the fixture helper/witness root contract. The current module uses `tockteam-user-raycast-roster-<uuid>.noindex` (`work/saved-menu-comparison-tiny-harness.mjs:43`). No runtime failure is claimed for the draft.

3. **[P3] Historical fake `readdirSync` callback binding — corrected before execution.** The earlier test draft passed `basename` directly to `map`, which also supplies the array index as `basename`’s optional suffix. The current fake uses `.map(path => basename(path))` (`work/saved-menu-comparison-tiny-harness-lifecycle.test.mjs:95–99`). The earlier draft was not run, so this is a test-fixture correction, not a recorded failed run or product defect.

**Totals:** 1 open private-module P2; 0 current test/freezer blockers; 1 historical private-tooling P2 finding fixed before execution; 1 historical test-fixture P3 fixed before execution; 0 product findings.

## Test And Freeze Assessment

The test reads the pinned module as text. It checks and removes the exact ten static imports, replaces all five exact dynamic imports with an injected loader, and rejects any remaining `import` or `export` token before evaluating the body. It uses real Node assertion, path, URL, crypto, and native Promise utilities, but does not import the application modules. The only real filesystem call in the test is `readFileSync` for the source text. Its synthetic paths live only in a `Map`; unexpected fake filesystem, witness, emitter, harness, or loader calls throw.

The module gate resolves only after setup has made the fake root and `private-src`, captured the known receipt, and reached its first dynamic catalog load. At that point the test verifies there are no fake pending filesystem operations, calls `dispose()`, records the exact Map and cleanup counters, and only then rejects the gate. It awaits the original setup rejection by identity and performs final fake cleanup before checking the first-dispose oracle. That ordering makes the expected failure observable without leaving a synthetic root behind. A source-extraction mismatch or unexpected fake-port call is correctly distinguishable from the intended lifecycle RED.

The freezer is a copy-and-pin step, not an executor. It pins seven exact source/review files, the runtime, helper, repository state, and external helper; writes into a new private root with exclusive files and readback checks; then rechecks the inputs. The single test invocation is bounded by its 10-second timeout and the stated staged Node profile. The actual command environment, hard source/runtime hashes, clean HEAD, and absent output root must still pass the freezer’s prescribed external preflight before the one test run.

## Limits

A genuine RED should be the first `dispose()` fulfilling or changing/removing fake state while setup is pending, followed by the test’s final oracle failure. Preserve that exact result. Do not retry automatically or treat a source-extraction/port mismatch as the lifecycle RED. Any later guarded source requires a fresh source review and a fresh profile.

The current module’s P2 means this review does not approve actual setup. Actual public catalog/harness imports, filesystem mutation witness behavior, package admission, controller cleanup, comparison IPC, native addon, host clock/resources, benchmark timing, and full-goal acceptance remain unverified. The identified package edges `color` and `fast-xml-parser` also remain future admission work before an actual harness run.

All three review references were applied: code simplification, security and hardening, and performance optimization. The test is intentionally bounded and uses explicit ports rather than global filesystem/process patching; no performance claim is made. No test or freezer was run as part of this review.
