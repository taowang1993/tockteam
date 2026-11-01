# Read-Only File URL Fix Result Review

**Review references applied:** Code Simplification, Security and Hardening, and Performance Optimization.

## Reviewed Source And Evidence

- Current witness: [saved-menu-fixture-mutation-witness.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs:398), SHA-256 `0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2`.
- Pure helper: [saved-menu-readonly-file-url.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-readonly-file-url.mjs:1), SHA-256 `dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b`.
- Unchanged controlled test: [saved-menu-fixture-readonly-url.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url.test.mjs:1), SHA-256 `593361a4bdf171d02677ea0f44e5913cfb6f1d1a0d24a6a1d165bd9cd0a014e8`.
- Controlled RED: [exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url-cycle-01-red.noindex/exec-result.json), chunk `2be721`, exit 1; postflight exited 0.
- Controlled Green: [exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url-cycle-01-green.noindex/exec-result.json), chunk `214880`, exit 0; postflight [source-postflight-exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url-cycle-01-green.noindex/source-postflight-exec-result.json), chunk `67bf36`, exit 0.
- Earlier actual IPC setup failure: [exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-cycle-01-green.noindex/exec-result.json), chunk `7c0b14`, exit 1; its postflight exited 0.

## Findings

1. **[P2, historical private-tooling issue; fixed in the controlled source seam] The witness read-only open path rejected Node's ESM loader file URL.** The preserved RED reproduces the original `typeof path === 'string'` guard failure at `saved-menu-fixture-mutation-witness.mjs:420`; it fails once at the expected URL-read oracle, reaches no fake native open for that URL, and classifies one controlled behavior failure with zero fixture-setup failures. The same source shows the ordinary string read and tracked close passing. The current change adds one helper import and one normalization call in the read-only branch. The `wx` mutation branch remains before it, and the existing canonical-path, root-membership, flag, descriptor-registration, and close checks remain in place.

   The controlled Green passes the unchanged test: all five accepted reads complete and close through the extracted witness code; the missing-file case preserves the original `ENOENT`; write-capable flags and `wx` URLs make zero fake native calls; proxy traps, own URL getters, and coercion callbacks remain at zero; fake descriptor and node maps are empty before the final oracle. The postflight matches all eight source copies to their originals and records zero fixture errors. This resolves the observed private witness defect for the tested URL shapes. Current confirmed source findings: 0. Product findings: 0.

## Result Classification And Cleanup

The controlled RED and Green are separate runs of the same one-test fake-port test. Including the earlier actual IPC setup failure, the three attempts comprise one controlled RED, one controlled Green, and one actual fixture-setup failure: three tests total, one pass and two failures. The actual IPC attempt's saved child error reports the same URL type guard during Node ESM source reading. Its postflight records that the public harness and package modules were not invoked, the child exited with code 9 without a forced signal, the known child fixture and temporary directory were removed, the 264-byte parent receipt was removed, bindings were restored, and no fixture cleanup error occurred. That run remains a failed setup attempt, not an actual public-harness result.

## Limits

The Green compiles the exact extracted witness functions and imports only the pure normalizer; it does not import the witness module or install hooks. Its URL objects come from the test's Node URL API, so it does not establish that Node's ESM loader uses the same URL realm or that the patched witness accepts the loader's object in a live setup. The previous actual attempt was not retried. A fresh source/dependency audit and concrete launch review are required before any later actual public-harness attempt. No actual harness behavior, package execution, native addon, host resource, benchmark clock, or performance result is established. All seven assessment controls remain false; `.3.7` and the full goal remain open.
