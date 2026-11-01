# Owner-Refusal Launch Review

## Verdict

**GO for one exact owner-refusal attempt only.** Current findings: 0. Product findings: 0. I applied the code-simplification, security-and-hardening, and performance references. This is a pre-launch review; I did not run the freezer, test, postflight, or any source module.

Reviewed pins:

- Test `saved-menu-comparison-harness-ipc-owner-refusal.test.mjs`: `220c7714021689c2c2cfbdc863b5695c6098db05ca7faac02041dcf49e51d380`.
- Contract: `8159dbef3f3ecabbb65af1ecbe0da73f3ac35890b355fc18fc281462ff7151c9`.
- Freezer: `85256f7727ea362667cad2ae2dde52980409bba15ddd9c00b73a540d2dd567e9`.
- Caller preflight: `5280e46ae56df40a9a49259394f42daac43522cff767970cfe8a1e7e3ddb7726`.
- Postflight template: `ee413bb68390dda74b0c71a32d9363a7a58f6cdecaf9ea5b064e23cd93b5a169`.
- Shared child/helper/factory: `847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc`, `3f48a13e7926896a7b70044794b677990bcb5dbd79e5ee8e5c973b3486bc2593`, and `cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2`.

## Why This Single Attempt Is Bounded

The test seeds the parent writer with the original owner, replaces only the known `owner.json` with an exclusive, mode-0600 `owner-next.json`, renames it into place, and captures a complete receipt before spawning the child. The child performs the already-reviewed tiny public-harness setup and parity, then the worker’s first `before-case` checkpoint reaches the real parent writer. The changed owner causes the writer’s guard to throw. The test checks one writer call, zero acknowledgements, no continued packet, and that the parent drain retains the exact original `AssertionError` object.

The child receives an identity-matched STOP, aborts its pending progress request, waits for callbacks and work to settle, and disposes only its receipted fixture. The test requires child close with code 7 and no signal, the expected child error report, zero pending control callbacks, restored mutation hooks and zero descriptors/file handles, exact listener retirement, and a cleanly removed private TMP. Parent drain rejection is the expected settled state. The outer fixture helper checks that the known replacement still matches its full receipt before removing it; failure-time inventory does not grant cleanup authority. The postflight template checks the exact child/parent/TMP absences and the bounded diagnostics. It is data-only until filled from the original terminal tool return.

The actual test command must pass (exit 0) while asserting the child’s expected exit code 7. Use the reviewed freezer with its exact arguments, run both checksum manifests from the newly frozen root, and invoke only `node --test --test-concurrency=4` on this test file under the specified clean environment. Preserve the four original tool-return objects and run the read-only postflight after the test. Stop and preserve evidence on any unexpected outcome; no retry is authorized.

## Security, Architecture, and Limits

The freezer checks the clean head (`70e4c705516661cae72565d2083461ba934a169b`), Node/runtime and helper hashes before import, then binds this test, contract, review, freezer, shared sources, and dependency records into a new private root. It rechecks the 131 public-source files, 46 installed-package files, 14 aliases, 12 package roots, module-format record and exact absence paths. The external manifest has 178 entries; together with 37 local entries, the combined checks cover 215 entries. The exact test selector and concurrency are fixed. No retired actor is probed.

The preflight and freezer provide integrity checks, not package-origin authentication or a same-UID sandbox. The source audit records 92 runtime-or-mixed reachable files but does not claim complete runtime closure. The prior positive public-harness run supports the shared setup path; this attempt exercises only parity and the first refusal path. The harness matrix must remain incomplete (`harnessContract: null`) for this negative case. Clock observations and native hashing stay simulated; there is no resource sampling, performance measurement, full fixture, add-on, GUI, account, or broad comparison claim. The seven assessment controls and full-goal flags remain false. `.3.7` and the broader goal remain open.

## Historical Correction

An earlier child draft could replace an already-selected owner-refusal exit code 7 with 9 when a repeated drain rejected. The final child preserves the first failure and exit code; this was corrected before execution and is not a behavioral RED. The earlier positive attempt that failed during file-URL setup and the controlled file-URL RED/GREEN are separate histories, not evidence for this owner-refusal case.

## Exact One-Run Sequence

Run the freezer from the repository with login disabled, substituting this review’s final SHA-256 for `<review-sha>`:

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 TOCKTEAM_PROGRESS_FREEZER_SHA256=85256f7727ea362667cad2ae2dde52980409bba15ddd9c00b73a540d2dd567e9 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-comparison-harness-ipc-owner-refusal-02-proof.mjs saved-menu-comparison-harness-ipc-owner-refusal-cycle-01.noindex 847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc 220c7714021689c2c2cfbdc863b5695c6098db05ca7faac02041dcf49e51d380 <review-sha>
```

From the newly created root, run `/usr/bin/shasum -a 256 -c SHA256SUMS EXTERNAL-SHA256SUMS`. Only if both manifests pass, run the single test:

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-owner-refusal-cycle-01.noindex/saved-menu-comparison-harness-ipc-owner-refusal.test.mjs
```

Retain the original terminal return objects. Then run one read-only postflight using the template pinned above and the actual test return; do not reconstruct that return from output text or rerun the test. Any unexpected result stops this sequence.
