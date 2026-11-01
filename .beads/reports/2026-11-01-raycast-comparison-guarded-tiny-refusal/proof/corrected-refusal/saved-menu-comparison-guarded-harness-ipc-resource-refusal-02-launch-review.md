# Guarded Harness IPC Resource-Refusal Launch Review

## Decision

**Conditional GO for one fresh, corrected resource-refusal test attempt only.** The corrected test and its source inputs are pinned, the caller preflight completed successfully, and the expected refusal/cleanup path is bounded. The prior conditional GO was consumed; this is a separate profile and root. No test, freezer, pre-import guard, or application module has been run for this profile.

The conditional GO permits one metadata-freezer run, its external checksum check, and one preparation and run of the pre-import guard. The guard is currently a `CONFIG_LITERAL` template, not a runnable pinned file. The test launch remains blocked until the fresh freezer and external checks both exit 0, then the guard is materialized from their original return objects, pinned, syntax-checked, and itself exits 0. Populate its data with a safe function replacer or equivalent literal serializer, pin the resulting bytes, and preserve the actual tool returns. If preparation or any check fails, preserve the result and stop; do not launch the test or retry.

## Reviewed Inputs

| Input | SHA-256 |
| --- | --- |
| Corrected refusal test (7,586 B) | `8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d` |
| Preparation-only contract (7,610 B) | `a562bfb625bee888339319518e40be86bc8e163edb913cd39c62a2b307324ef3` |
| New-profile freezer (20,609 B; syntax-only, not invoked) | `fc1bda1922fb8f0213f2a694476dc5a35313576d6893c6d67c69dcb135809395` |
| Corrected caller preflight source (35,491 B) | `ade2a8bb41ef29846ad015654e93e339631b87c0272b3665836bd44c5439570c` |
| Original caller preflight return (actual chunk `9280b9`, exit 0; no `session_id`) | `84579420e90a36bbf91993cc787b06d5c5b3f14d1f2bf84870bb9e80eccc00a4` |
| Postflight template (18,175 B; syntax-only, not executed) | `bb924d5dcf88048b3247c95ec2501ff5a6bf1ba682d1816ca204b91460ab6669` |
| Pre-import guard template (9,481 B; syntax-only, not executed) | `b3f3f199ccecf03049901b3fbd93eeac8e96d5f135779ae45dab1d88d85c5bce` |
| Child / parent actor helper / guarded tiny factory / guarded adapter | `d0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2` / `2a685855c34aa0b851b0c94cd2a78eee2f355e75b840f8244b564a0957befa27` / `38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60` / `a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df` |

I confirmed the corrected test differs from the previously failed refusal test only at its persisted-stage expectation. The current repository is clean at `266defd03aca720df332ff4ff51da6ec78fd4a70`; the corrected profile root is absent.

## Findings

1. **Historical private test-oracle P2, fixed in the corrected copy.** The earlier refusal attempt (`926193`) failed at the test assertion that expected `before-case` for the persisted checkpoint. The unchanged progress server prefixes worker stages, so the saved stage is `worker-before-case`; the resource guard's separate local stage remains `before-case`. The strict failure postflight records that exact mismatch and cleanup, and confirms later parent assertions did not run. The corrected test changes only that string at line 57. This is a test expectation defect, not a producer or product failure; the corrected test remains unexecuted.

2. **Historical preflight-generation error, fixed before any test attempt.** An earlier generated caller source failed syntax parsing before its helper import or checks. The corrected caller uses function-based replacement, and its saved actual result (`9280b9`) is terminal exit 0. This was a preparation failure, not a test or product result.

**Current findings: 0. Product findings: 0.** The prior refusal result remains failed and preserved; it is not upgraded by this review.

## Correctness and Cleanup Review

The refusal is injected only after the three parity restores complete. The worker then requests `before-case`; the progress server persists the prefixed `worker-before-case` record and the parent ACKs it before the guarded harness evaluates its local `before-case` resource boundary. The one-byte-below-floor sample therefore should fail before the case body, with one durable request/ACK and no after-case or finished request. The corrected test checks the saved protocol stage separately from `guard.firstFailedResource.stage`, requires no completed case or row, keeps the assessment unevaluated, and checks the original resource error identity inside the child. It does not infer error identity from serialized JSON.

The test also checks three parity results, 27 simulated controller closes, 24 sample events, 12 injected clock reads, and synthetic resource history (`30 + floor(setupCurrentnessCalls / 128)` records). It requires the resource/clock/owner counters to remain unchanged through disposal. These are bounded harness observations; they do not demonstrate host-resource behavior, a real benchmark clock, native-addon hashing, or performance gain.

The refusal cleanup path is consistent with the reviewed child and parent helpers: work settles before disposal; disposal bypasses work-admission checks but retains identity/receipt checks; the witness must restore with no open descriptors, handles, or pending operations; the child reports the resource refusal and disconnects; and the parent awaits the actual child close, control and ACK callbacks, delivery observers, drains, and owned-listener removal before removing only the matching complete parent fixture and its empty private TMP directory. The test checks the child fixture receipt, all required cleanup fields, no forced stop, no continued control, and no fixture-cleanup error. A passing Node test is required; a child exit code of 7 by itself is not acceptance.

## Freezer, Caller, and Launch Boundary

The freezer allows only the new root `saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.noindex`, mode `resource-refused`, and corrected test `saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs` at its pinned hash. It pins 49 unique source inputs, checks the current head and clean status, runtime, ledger, module-format records, source/package inventories, aliases, package roots, and literal resolutions. The frozen root is new, private, and exclusive; copies use bounded reads and exclusive 0600 writes with fsync, close, readback, full identity/hash checks, and a final exact-name check. Its manifest and checksum plan are 50 local entries (49 sources plus `frozen.json`) and 178 external entries. It invokes no test or application source.

The successful caller preflight independently confirms 48 current inputs and the required dependency counts and verifies that the new root and review note do not yet exist. After the freezer and external checks pass, materialize a new file outside the proof root, `work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-preimport.txt`, from the exact pinned template using a function replacer for its single `CONFIG_LITERAL`. Populate that literal with `JSON.stringify` of the actual frozen SHA/root, the original external-check return object, the 49 expected original input pins (the caller's 48 plus this review), runtime, and ledger. Create the file exclusively at mode 0600, fsync and close it, read it back through the bounded identity/hash checker, record its full identity and hash, syntax-check those exact bytes, verify that saved pin, then run it once as a metadata-only pre-import gate. Require exit 0 and its exact summary for 49 inputs, 131 source files, 46 package files, 14 aliases, 12 package roots, 51 resolutions, 50 local plus 178 external checksum entries, and 52 initial proof-root leaves before the test launch. This extra file does not change the frozen 49-source input count and the guard imports no application or test source. Require the actual freezer, checksum, and pre-import returns to be terminal with exit code 0 and no live session; do not treat manifest flags as execution authority. If materialization, pinning, syntax, the guard, any later check, the test, or cleanup fails, preserve the result and stop; do not retry.

The exact freezer invocation is:

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 \
  TOCKTEAM_PROGRESS_FREEZER_SHA256=fc1bda1922fb8f0213f2a694476dc5a35313576d6893c6d67c69dcb135809395 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-proof.mjs \
  saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.noindex \
  d0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2 \
  8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d \
  <final SHA-256 of this review>
```

First verify both local and external manifests with `/usr/bin/shasum -a 256 -c SHA256SUMS EXTERNAL-SHA256SUMS` from the fresh root. Then materialize, pin, syntax-check, and run the metadata-only pre-import guard as described above. Only after all of those returns are terminal with exit 0 may the one test command run:

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.noindex/saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs
```

Keep the specified child 20-second fallback, parent 25-second close wait, 45-second test timeout, and two-second callback/retirement bounds. Do not run an old profile or another selector. After a terminal test exit 0, run the pinned success-only postflight once and preserve the four original freeze/check/test/postflight return objects. If the test fails or cleanup is uncertain, stop dependent execution, preserve the original failure, and obtain a separately reviewed read-only failure inspection; never run the success postflight as if the test passed, and do not retry.

All three review perspectives were applied: correctness and failure/cleanup ordering; boundary and filesystem hardening; and simplification/performance proportional to this small, single-case characterization. The test-only correction adds no dependencies or runtime branches, and no performance claim is made.

## Scope Limits

This review approves only the one corrected synthetic resource-refusal attempt, after the explicit pre-import gate. The resource reader, observation clock, and native-call counters are injected/synthetic. There is no full-size fixture, host-resource measurement, real benchmark, native addon, full comparison matrix, application command execution, or proof of the seven independent assessment controls. Task .3.9, the parent comparison driver, performance work, and the full goal remain open.
