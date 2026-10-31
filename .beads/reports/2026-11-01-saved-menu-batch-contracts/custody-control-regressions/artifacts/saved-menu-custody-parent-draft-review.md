# Saved-Menu Custody Parent Draft Review

## Scope and verification

This is a static review of the private parent supervisor draft, not a product or launch approval. Reviewed bytes:

- `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-supervisor.mjs` — SHA-256 `dadad22239524d7e928344ffe4bcc2a120d8529c0b9433bdab3590e4e4ecd544`.
- `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-child.mjs` — SHA-256 `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec`.
- Imported coordinator `/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs` — SHA-256 `863f1c837308d64dd454dcb4135549f69299d38d9f307534eff832e9de1576c5`.
- Imported custody helper `/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-process-custody.mjs` — SHA-256 `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41`.
- Lifecycle helper `saved-menu-snapshot-lifecycle.mjs` — SHA-256 `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb`.
- Progress writer `saved-menu-snapshot-progress-writer.mjs` — SHA-256 `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`.

I read the repository `AGENTS.md`, the review skill, and applied all three required references: Code Simplification, Security and Hardening, and Performance Optimization. No tests, imports, process queries, builds, or launches were run for this review. The parent-reported `6ffd21` attempt was a harness-linking failure, not a behavioral RED; it is not treated as source evidence.

**Confirmed findings: 7.** The findings are ranked by impact. They concern this private draft only.

1. **[P2] A failed temporary-directory pin is reported as successful removal.** In `saved-menu-snapshot-custody-supervisor.mjs:142-150, 172, 229`, `mkdirSync(temporary)` precedes `temporaryIdentity = rootPin(temporary)`, while `removeTemporary()` returns `true` whenever `temporaryIdentity` is unset and the report then sets `temporaryAbsent: true`. If the path already exists, or creation succeeds but `rootPin()` fails, cleanup confirms removal without checking the path; the report affirmatively says it is absent even when the directory may remain. Track whether creation was attempted and only acknowledge absence after an identity-bound check/removal; otherwise preserve the path and report cleanup as unconfirmed.

2. **[P2] A checkpoint failure can replace the original resource refusal.** At `saved-menu-snapshot-custody-supervisor.mjs:164-168`, the `resources.check()` catch writes `refused-resources` before rethrowing. If that progress write fails, the lifecycle records the writer exception instead of the refusal (whose record is carried on the original error). Preserve both errors in order and keep the refusal visible in the final evidence.

3. **[P2] The owner does not bind the code that actually runs.** The coordinator is statically imported from the live repository at `saved-menu-snapshot-custody-supervisor.mjs:9`, before `main()` and its guards. Its path and transitive imports are absent from `sourceNames` at lines 72-75, while `sourceGuard()` hashes only the copies below `root/frozen`. The direct CLI guard at lines 242-244 checks only that the argument matches this module URL; it does not require that URL to be the owner-frozen supervisor path. A dirty helper or an invocation from an unfrozen copy can therefore execute while the frozen-copy check passes. Additionally, `gitHead()` at line 58 inherits Git override variables such as `GIT_DIR`/`GIT_WORK_TREE`, so its HEAD comparison is not necessarily against the fixed checkout. Freeze and hash the coordinator’s complete import graph, require the actual supervisor URL to match its frozen path, and run the repository check with a fixed Git environment. The `/bin/ps` call at lines 22-24 also inherits the full ambient environment; pass only the required locale and other fixed values.

4. **[P2] A duplicate or late ready packet is silently accepted.** At `saved-menu-snapshot-custody-supervisor.mjs:183-193`, the first valid packet resolves `readyPromise`; a later packet fails `!readyValidated` and calls `rejectReady()` on the already-fulfilled promise. That rejection has no effect, and no protocol-fault flag affects `complete`. Latch any post-ready message as a protocol failure and require that latch to remain clear through child close.

5. **[P2] A second interrupt can terminate the supervisor during cleanup.** `process.once()` is used for SIGINT/SIGTERM at `saved-menu-snapshot-custody-supervisor.mjs:153-156`. After the first signal starts asynchronous child draining, its handler is removed. A second signal then receives Node’s default action and can end the parent before cleanup and terminal reporting finish. Keep idempotent handlers installed until cleanup/reporting has reached its terminal state, then remove them.

6. **[P2] A new SecurityAgent is not durably recorded before stopping actors.** `inspect()` stores a matching process only in the in-memory `securityRows` array at `saved-menu-snapshot-custody-supervisor.mjs:103-109`, then throws. The coordinator’s failure path invokes `stopActors`; the report is written only after that cleanup at lines 217-236. A crash or interruption during teardown loses the pre-stop evidence. Write a bounded checkpoint containing the observed row before throwing or signaling, and retain both the detection and checkpoint errors.

7. **[P2] The terminal report discards lifecycle failure causes.** `runSnapshotLifecycle()` exposes ordered failures and an aggregate cause (`saved-menu-snapshot-lifecycle.mjs:72-77`), but the supervisor records only `String(lifecycleFailure.stack)` at `saved-menu-snapshot-custody-supervisor.mjs:225-231`. That wrapper stack does not include the helper’s non-enumerable `.failures` entries or underlying causes, leaving admission, checkpoint, stop, or removal failures without useful diagnostics. Project the helper’s known bounded failure records into the report rather than serializing only the wrapper stack.

## Unverified conditions and remaining gates

- The root census predicate at `saved-menu-snapshot-custody-supervisor.mjs:195-198` requires a nonempty `session` token. The custody helper treats session as optional extra evidence (`current-compatibility-build-process-custody.mjs:4-5`), and the earlier design allowed an opaque Darwin `sess` value to be unavailable. The current code therefore refuses to release the child when that field is absent. This is a statically confirmed availability condition, but I did not query the host process table and make no claim about what this host returns; decide the required-field contract or test the refusal path before any launch.
- The static checks are not a same-UID sandbox against a concurrent writer replacing files between path checks and reads. No such race was exercised.
- The parent coordinator, real child, actual cleanup/drain behavior, resource availability, native/addon behavior, large fixture, timing, application, and GUI remain unverified. Nothing here grants launch approval or changes the open broader acceptance gates.

## Review perspectives

Code Simplification, Security and Hardening, and Performance Optimization were all applied. The material issues are ownership/provenance, cleanup truthfulness, error preservation, and bounded teardown observability. I found no evidence to support a performance claim from this draft; no benchmark was run.
