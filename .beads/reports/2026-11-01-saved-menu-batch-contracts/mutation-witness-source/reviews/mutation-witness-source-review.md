# Saved Menu Fixture Mutation Witness Source-Stage Review

## Verdict

**Current findings: 0. Product findings: 0.** The source-stage witness and its focused tests are consistent for the narrow synchronous lifecycle reviewed here. This is not acceptance of the full fixture builder, async or FileHandle mutation paths, actor custody, full cleanup, large fixtures, native work, or performance.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Historical Private-Tooling Findings — Fixed

1. **[P2] Draft 01 lacked an aggregate live-byte bound — fixed in draft 02.** The initial implementation bounded individual files and entry count but not total live fixture bytes. A large tree could exceed the receipt helper’s 5 GiB inventory limit before the witness refused it. Draft 02 added a 5 GiB `liveBytes` cap, checks before writes, and accounting for creation, the reentrant empty-file/open path, replacement, and verified unlink (draft 02 lines 18, 126, 197–210, 262). Draft 03 retains the checks. This was found statically and was not a runtime RED.

2. **[P2] Draft 02 treated ENOENT for a known path as an ordinary missing read — fixed in draft 03.** A witnessed entry disappearing between its identity check and `openSync` could leave the failure latch unset. Draft 03 distinguishes known tracked paths from allowed missing outside/unknown read-only paths, and latches failure for ENOENT on a known entry (draft 03 lines 229–249). This was found statically before execution.

3. **[P2] The first boundary-test draft could swallow a falsy thrown value — fixed before the final run.** Its cleanup logic used `if (primary)` to decide whether the operation failed, so `throw 0` could be mistaken for success. The final test tracks failure with a separate boolean and preserves the thrown value (current boundary test lines 58–60, 70–72, 109–112). This was a test-harness defect, not a product finding.

4. **[P2] The first boundary-test draft had an untracked raw-close fallback — fixed before the final run.** After an intentional refusal it could call the original `closeSync` directly, bypassing the witness’s descriptor map and cookie check. The final test closes through the installed wrapper, checks the descriptor’s device/inode first, and confirms the descriptor is actually closed (lines 69, 74–90, 154–167). This was a fixture-cleanup defect; it did not establish a product bug.

## Reviewed Source and Lifecycle

The private witness module `work/saved-menu-fixture-mutation-witness.mjs` is SHA-256 `c94e07f7ef13c3e20454641367fcee27530cb7c252f5426c045189f0418f91a4`, byte-identical to the reviewed draft 03. The source lifecycle test is `51edfbf66261efda141eac78e680c57dde96f988ee68a9dd0a60d5c1752498c4`; the final boundary test is `7fb1cd749b507a814313767af7d1ad2fb3c4301dea4eba9ab2926123e70795a5`.

The tested sequence begins with a newly created, owner-pinned, empty 0700 root. The witness validates the root identity and refuses to adopt preexisting children. It observes the source directory creation and both exclusive writes: a UTF-8 string at 0600 and a Buffer at 0700. The test captures and removes the v1 source receipt, recreates the source directory, writes v2, captures a complete root receipt, seals/restores the hooks, verifies quiet reads, and removes the root only after receipt equality. File sizes and hashes, ownership/modes, event counters, and frozen snapshots are checked against the expected lifecycle.

The implementation keeps limits on entries, file size, total live bytes, event count, open descriptors, path length, and depth. Its map tracks exact children and identities; writes are read back and hashed; removals require a receipt issued by the witness; a complete receipt must match the tracked tree and the latest event epoch before hook restoration. Post-open descriptor validation registers the descriptor first, so a failure leaves uncertainty visible and blocks restoration or cleanup. The hooks preserve and verify the selected default-object and ESM bindings. This is a deliberately narrow source-stage observer, not a sandbox for arbitrary filesystem APIs or callbacks.

## Verification and Limits

The saved positive source-stage execution is `work/saved-menu-comparison-mutation-witness-source-cycle-01-green.noindex/exec-result.json` (exit 0, 1/1). The final boundary execution is `work/saved-menu-comparison-mutation-witness-source-boundaries-01.noindex/exec-result.json` (exit 0, 5/5, no skipped/cancelled tests). It verifies a falsy owner-guard refusal, closes a tracked directory descriptor through the hook after an unsupported rename refusal, and refuses an externally created but unobserved entry. The same run includes the positive lifecycle selector. Receipt diagnostics show the small fixtures were removed after verification; no larger fixture or process-custody claim follows from that.

The final boundary manifest pins the witness, both tests, hook manager, promise observer, receipt helper, preparer, FileHandle hook reference, and staged Node. Its external preflight reports all 11 pins verified. The test histories and corrected drafts are preserved separately; the four findings above were fixed before the final successful boundary run.

The 5 GiB aggregate cap is not exercised by this tiny fixture. `fchmod`, `fsync`, `rename`, `rm`, other setup mutations, async filesystem APIs, and FileHandle operations are not implemented for this source-stage contract; the selected unsupported operations fail closed. Full fixture-builder integration and cleanup remain unverified. The checks ran no full builder, host resource sampler, native addon, large fixture, or performance comparison, and make no timing claim.
