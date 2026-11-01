# Guarded Tiny Harness IPC Resource-Refusal Caller Review

## Scope and Verdict

I reviewed the saved pre-negative caller source, its original terminal return, the unchanged refusal test and freezer profile, the accepted positive result, and the existing conditional launch review. The three review perspectives cover code simplification, security and hardening, and performance optimization. I read these files as data; I did not execute the caller, import source modules, launch tests or producers, or query actors.

**Confirmed caller findings: 0. Product findings: 0.** The pre-negative caller result meets the condition for the already-reviewed negative-only attempt. This confirms the conditional GO in `saved-menu-comparison-guarded-harness-ipc-launch-review-01.md` for one resource-refusal case only. It does not authorize another positive run or expand the test scope.

## Caller Evidence

The caller source is `work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-01-caller-preflight.txt`, 30,398 bytes, SHA-256 `2a0d31eecec4666edfa751db4bfe86287e57e5a224222cccd812b9af244530ae`. Its preserved original tool return is 22,634 bytes, SHA-256 `42363d98bb23bc864e620b97b5c214a5a21c9a0070b233fa47b25406373efb8f`, chunk `26fd04`, exit code 0; the return has no `session_id` field. Its checks revalidate 44 source inputs by full identity and hash, the 131-file source audit, 46-file package audit, 14 aliases, 12 roots, 51 resolutions, runtime, ledger, module-format records, and clean source head `2d219e0b4c430e090e691ac3217188139ec31df3`. It pins the external custody helper before import and checks the helper again afterward.

The caller also binds the accepted positive root: manifest SHA-256 `ef64ed70e36ce4334071bf2595ed7b3157661982fd6ba2dfc6a69960a0811b57`, 51 preserved leaves, four original API-return byte joins, and the positive result review SHA-256 `0d4a712c49f060066800be59ef8180d1a13213aceaa81160ec9b601727f1e01e`. It checks the positive result and postflight records, verifies the positive fixture and TMP absences, and confirms the new refusal root is absent. It reconstructs the positive external checksum manifest from the pinned input set; the corresponding prior profile used 45 local and 178 external checksum entries, 223 combined.

The caller records `launchApproved: true` as its own check output. I do not treat that field by itself as authorization: the readiness conclusion follows from the prior conditional review, the accepted positive result, and the checks just described. The preflight does not create a fixture, import application or repository source modules, or invoke a producer; it imports only the pre-pinned custody helper.

## Conditional Negative-Only GO

The existing freezer `work/freeze-saved-menu-comparison-guarded-harness-ipc-02-proof.mjs` remains SHA-256 `1bde43a6f1cefeaa567225cc0819f3fadf2692ccac49ad783db1f886331453c3`; it pins the refusal test `df922f4d756014f5743641bbf32f46d3d27542121d4965b4e74ee947b4b4b39b`, child `d0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2`, unchanged parent fixture `2a685855c34aa0b851b0c94cd2a78eee2f355e75b840f8244b564a0957befa27`, and the reviewed current source set. The test and contract remain unchanged. The contract's single refusal profile lowers only the injected free-memory value after parity; it does not measure host resources.

I confirm the prior conditional GO is now active for **one exact refusal-mode freeze, external checksum check, and test invocation** under the already specified staged Node, minimal environment, concurrency, and fixed deadlines. Require the fresh root to remain absent through freezing, all checksum entries to pass, and the copied inputs to match their pins before invoking the exact refusal selector. Preserve all original tool returns, then perform the planned read-only postflight once. Any mismatch or uncertain cleanup stops the sequence; do not retry or replay the positive case.

## Remaining Limits

The resource-refusal behavior and its cleanup after an in-work refusal remain unverified until that one case produces an actual terminal result and postflight. Synthetic resources, observation clocks, and native-hash counters do not establish actual host-resource availability, benchmark timing, native-addon execution, performance gain, or full-size fixture behavior. No broader application, GUI, account, or full-goal conclusion follows. The parent comparison driver and full goal remain open; the earlier .3.7 checkpoint is closed.

This review applies all three references: code simplification, security and hardening, and performance optimization.
