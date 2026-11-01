# Read-Only File URL Controlled Green Launch Review

**Decision:** Bounded GO for one controlled Green run of the unchanged fake-port test with the pinned pure helper and witness source. This does not authorize a public-module load or another actual IPC attempt.

**Review references applied:** Code Simplification, Security and Hardening, and Performance Optimization.

## Reviewed Inputs

- Witness: [saved-menu-fixture-mutation-witness.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs:398), SHA-256 `0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2`.
- Pure helper: [saved-menu-readonly-file-url.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-readonly-file-url.mjs:1), SHA-256 `dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b`.
- Unchanged test: [saved-menu-fixture-readonly-url.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url.test.mjs:1), SHA-256 `593361a4bdf171d02677ea0f44e5913cfb6f1d1a0d24a6a1d165bd9cd0a014e8`.
- Green freezer: [freeze-saved-menu-fixture-readonly-url-green-proof.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-fixture-readonly-url-green-proof.mjs:1), SHA-256 `e443056608a7e60612de7761e793d4869ea60eda6829c0d854b4df47948b4e59`.
- Preserved baseline: [exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url-cycle-01-red.noindex/exec-result.json), chunk `2be721`, exit code 1; read-only postflight exited 0.

## Fix And RED Assessment

The preserved RED is genuine for this narrow seam: the unchanged test failed once at the `file-url-read should open` assertion. Its diagnostic shows the actual witness string-path assertion rejected the URL (`actualBoolean: false`, `expectedBoolean: true`) before any fake native open. The existing canonical string read and tracked close passed. The postflight classifies one behavior failure and zero fixture-setup failures; all fake maps were cleared before the failing oracle. It remains a controlled extracted-function test, not product behavior evidence.

The current witness delta is exactly one pure-helper import and one normalization call in the read-only branch, after `live()` and before the existing canonical-path check. The `wx` branch remains ahead of normalization and unchanged. The helper preserves strings; for non-strings it rejects proxies and non-native URL prototypes, reads `href` with the built-in URL getter, converts only through `fileURLToPath`, and requires an exact `pathToFileURL` round trip. The existing absolute/canonical path check, root membership checks, read-flag validation, native open, descriptor registration before post-open validation, and tracked close remain downstream and unchanged. This keeps normalization from expanding write-path authority or accepting generic coercion.

The test is unchanged and exercises native file URLs, URLs with own accessors, URL-like and proxied values, malformed/non-file forms, the existing string path, missing-file `ENOENT`, write-capable flags, and `wx` URLs. It verifies accepted reads reach fake native open with canonical string paths and close through the extracted witness descriptor path. Invalid inputs do not reach fake native open or register descriptors. The optional helper import is limited to the exact helper import line in the pinned witness text. The test still compiles only uniquely anchored witness functions with explicit fake ports; the witness module, hooks, application modules, IPC and filesystem fixtures are not imported or created.

The RED established one historical private-tooling P2. The two-line source correction addresses it statically; the controlled Green remains the verification gate. Current static source blockers: 0. Product findings: 0.

## Bounded Run And Limits

The freezer is scoped to a fresh private proof root and exact pinned inputs, including the new pure helper and this review. It verifies the helper hash and existing runtime, ledger and external-helper pins, keeps the helper-only test selector and clean environment, and does not invoke the test. The proposed single Green invocation is the unchanged test under the pinned Node runtime with `--test-concurrency=4`, `HOME` preserved and the specified clean environment. All four native tool-return records and source postflight are to be preserved; any freeze, import, or extraction failure must be classified separately from the RED and stop without retry.

This Green only checks the helper and extracted open/close behavior against same-realm native URL objects and fake filesystem ports. It does not prove which URL realm the actual Node ESM loader supplies, load any application or package module, install the witness, or validate an actual public setup. A later public-harness attempt requires its own source and launch review. There is no performance measurement or performance claim. All seven assessment controls remain false; `.3.7` and the full goal remain open.
