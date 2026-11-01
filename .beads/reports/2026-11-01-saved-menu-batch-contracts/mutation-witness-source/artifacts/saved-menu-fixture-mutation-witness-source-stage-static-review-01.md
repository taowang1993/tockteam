# Saved Menu Fixture Mutation Witness Source-Stage Review

## Verdict

**Current findings: 0. Product findings: 0.** Draft 03 is internally consistent with the narrow source-stage lifecycle in the test. This is a static review only: the draft is not installed in `saved-menu-fixture-mutation-witness.mjs`, which remains the non-observing stub. No source-stage runtime result or full-witness acceptance is claimed.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Historical Draft Findings — Fixed Before Execution

1. **[P2] Draft 01 had no aggregate live-byte limit — fixed in draft 02.** The original draft limited each file and the number of entries, but it did not bound the total live fixture bytes. A large source tree could therefore exceed the receipt helper’s 5 GiB inventory bound before the witness refused it. Draft 02 adds a 5 GiB live-byte counter, checks `liveBytes + bytes` before a write, adjusts the counter for the reentrant empty-file/open path, and decrements it only after a verified unlink (`saved-menu-fixture-mutation-witness-source-stage-draft-02.mjs`, lines 18, 126, 197–210, 262). Draft 03 retains this guard. This was a private-tooling draft issue; it was found statically and was not a runtime RED.

2. **[P2] Draft 02 treated ENOENT for a witnessed path as an ordinary missing read — fixed in draft 03.** If a known entry disappeared between its pre-open identity check and `openSync`, the catch path could leave `failed` unset. Draft 03 tracks whether a missing read is allowed and latches failure for a missing known path, while preserving ordinary ENOENT for outside paths and unknown absent read-only paths (`saved-menu-fixture-mutation-witness-source-stage-draft-03.mjs`, lines 229–249). This was also found statically before execution, not a runtime RED.

## Source-Stage Trace

The current draft 03 pin is `c94e07f7ef13c3e20454641367fcee27530cb7c252f5426c045189f0418f91a4` (`work/saved-menu-fixture-mutation-witness-source-stage-draft-03.mjs`). The unchanged source-stage test is `51edfbf66261efda141eac78e680c57dde96f988ee68a9dd0a60d5c1752498c4` (`work/saved-menu-fixture-mutation-witness-source.test.mjs`). The actual witness file remains stubbed at `7d9f6f40ac6e6d60ff676649a81f113f45d42e61f5f2666127047ca5cc4d13e2`.

The test creates and validates an empty 0700 root before installation. The witness copies the supplied root identity, checks owner, canonical path and exact root identity, and refuses a nonempty root before it installs hooks (draft 03, lines 38–85). The test then uses the intended sequence: create `source-000`; write the UTF-8 note with exclusive 0600 mode and inert Buffer source with exclusive 0700 mode; capture and remove the v1 source receipt; recreate and write v2; capture the full root receipt; seal and restore hooks; verify subsequent reads do not change the event snapshot; and remove the full root only after exact receipt revalidation (test lines 55–72, 74–82, 105–110, 151–163, 169–201).

For each supported mutation, the draft checks the synchronous owner guard and current hook descriptors before acting. New paths must be absent and have a witnessed parent; created entries are inspected, content-read, hashed, and checked against the parent’s exact child list before they are recorded. Removal requires a receipt previously issued by the witness and rechecks the receipt against the tracked nodes. `sealAndRestore` requires the latest root receipt at the current event epoch, verifies the full tree, and refuses while descriptors remain open (draft 03, lines 91–128, 142–172, 174–214, 255–316, 328–347). This prevents a later tree scan from adopting an unknown or partial entry as owned.

The open wrapper records a descriptor immediately after successful open and before validating its `fstat`; a later validation error therefore leaves a record and the sticky failure state rather than claiming zero open descriptors. `closeKnown` checks the descriptor cookie and removes its record only after a successful close (lines 130–140, 215–253). Final cleanup in the test requires successful drain and restoration, zero pending/open resources, and a fresh full-tree receipt identical to the sealed receipt; otherwise it preserves the root and reports why (test lines 169–201).

Draft 03 bounds individual files at 16 MiB, live bytes at 5 GiB, entries at 100,000, mutation events at 1,000,000, descriptors at 128, path length at 4,096 characters, and depth at 24. It validates own-data option records and admits only the source-stage modes and exclusive writes. The test’s expected scalar counts match the v1 create/remove and v2 recreate sequence; the receipt helper independently checks file bytes, SHA-256, ctime, ownership, and exact tree inventory.

## Scope and Remaining Limits

The hook manager pin is `8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356`; the promise observer is `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d`; the receipt helper is `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0`. The selected sync hooks preserve and verify both default-object and ESM bindings. Source-stage writes use these synchronous APIs; unsupported selected operations fail closed. This is not a general filesystem sandbox: unselected APIs and arbitrary code remain outside the claim. The callbacks are trusted first-party ports, not hostile-plugin containment.

The 5 GiB aggregate fence is present in draft 03 but is not exercised by this tiny lifecycle test. This review also does not establish FileHandle or async filesystem coverage, hook-failure fault injection, fixture-builder integration, actor custody, or whole-fixture cleanup authority. The implementation rereads and hashes files for confirmation; no timing or full-fixture performance claim is made. No draft, test, product module, full builder, process, or filesystem probe was run for this review.
