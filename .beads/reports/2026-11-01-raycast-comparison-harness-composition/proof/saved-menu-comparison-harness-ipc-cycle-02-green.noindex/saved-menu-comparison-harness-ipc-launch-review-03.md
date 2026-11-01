# Saved Menu Comparison Harness IPC Launch Review 03

## Verdict and Scope

**Bounded GO for one exact public-harness IPC attempt** using the reviewed freezer, exact selector, and environment below, after Root verifies this note's final hash and the freezer's pre-execution source checks pass. No broader launch or acceptance is authorized.

Reviewed freezer `work/freeze-saved-menu-comparison-harness-ipc-green-02-proof.mjs` (SHA-256 `9dc86773d54b11d24956fddb1b71f23382d6a618418653f13a7e52966d754819`), contract `work/saved-menu-comparison-harness-ipc-green-02-contract.md` (`afda18abbedc98ad0daffc9418a6c67859544764f17b19077be37143a04a2d28`), and source review `work/saved-menu-comparison-harness-ipc-adapter-source-review-02.md` (`0b02efe8dff83285f9d1fe3246dad7f147aa7ff120265ad4e24009a9ceb465b1`). This review applies the code-simplification, security-and-hardening, and performance-optimization references. I did not run the freezer, test, application modules, package code, or any child.

**Current confirmed blockers: 0. Product findings: 0.** The freezer and contract align with the source review. The prior child drain-status P2 is fixed before execution, as recorded in the source review.

## Freeze and Input Checks

The freezer requires the exact destination basename, child and test hashes, staged Node v24.20.0 identity, empty `execArgv`, self-hash environment value, clean source head `70e4c705516661cae72565d2083461ba934a169b`, and unchanged ledger. It verifies the custody helper by a bounded no-follow/nonblocking FD read, full identity comparison, SHA, close-error handling, and pre/post-import recheck before importing its checked-file and directory-pin functions (`freeze-...green-02-proof.mjs:8-68`).

It copies 35 explicitly named inputs, including this review note, and checks all source/package file identities against the pinned audit records. It rechecks the repository package-format file and the specific recorded package-file absences. The stated 131 source files, 92 runtime-or-mixed reachable files, 46 package files, twelve package roots, fourteen aliases, and 51 resolutions are bounded inventory inputs; the freezer explicitly does not claim complete runtime closure or package-origin authentication (`:69-156, 177-183`). Its private destination must be absent, and each output is exclusive mode 0600, fsynced, closed, read back, and identity-checked; a partial root is preserved on failure (`:158-202`). The expected initial root is 38 files and the external checksum manifest has 178 entries; together with 36 local checksum entries, the combined check covers 214 entries.

The proposed sequence is appropriately narrow and should run exactly once:

```sh
# Run from /Users/taowang/projects/tockteam, with login:false.
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 TOCKTEAM_PROGRESS_FREEZER_SHA256=9dc86773d54b11d24956fddb1b71f23382d6a618418653f13a7e52966d754819 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-comparison-harness-ipc-green-02-proof.mjs saved-menu-comparison-harness-ipc-cycle-02-green.noindex 847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc b2844d0ee29930849fa380f691a848fd536b005fe3012496a14a98c336c5063a <REVIEW_SHA>

# Run from the newly created work/saved-menu-comparison-harness-ipc-cycle-02-green.noindex.
/usr/bin/shasum -a 256 -c SHA256SUMS EXTERNAL-SHA256SUMS

# Run from /Users/taowang/projects/tockteam, with login:false.
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-cycle-02-green.noindex/saved-menu-comparison-harness-ipc.test.mjs
```

Stop on any mismatch or unexpected freezer result. Preserve the original terminal tool results and run the described read-only postflight once, whether the test succeeds or fails. Do not replay the test or inspect retired actors.

Replace `<REVIEW_SHA>` with the SHA-256 of this final note; the freezer checks that value against the copied note.

The contract keeps the previous synthetic baseline, the first public setup failure, and the controlled URL-helper RED/GREEN distinct. The current sequence is a fresh scoped integration attempt after the controlled URL fix; a failure remains a failure and does not authorize a retry.

## Required Result and Limits

A passing result must show actual child exit 0 with no signal or forced stop; 19 parent-written checkpoints and retired ACK callbacks; two retired control callbacks; fulfilled drains; removed owned listeners; no stderr or truncated output; and removal of the child fixture, empty private TMP, and parent fixture using their existing complete receipts. The test then checks the three parity cases and nine cases, twelve restores, 108 simulated controller closes, and unchanged payloads. The observation clock and native hash calls remain simulated, and all seven assessment controls remain false with `materialGain: null` (`saved-menu-comparison-harness-ipc.test.mjs:30-73`; contract lines 23-39).

The helper accepts only the narrow canonical native file URL form while retaining the witness's existing path, flag, identity, descriptor, and close checks. The earlier actual setup attempt failed before public module loading on this URL boundary; controlled helper tests used fake ports. The real loader URL realm and successful public setup are therefore meaningful unknowns for this one run, not established outcomes. Package audits and copied source pins improve traceability but are not runtime-origin authentication. No actual native addon, host-resource sampling, benchmark clock, full 64-item fixture, GUI, installed profile, or gain assessment is included. The full goal and .3.7 remain open.
