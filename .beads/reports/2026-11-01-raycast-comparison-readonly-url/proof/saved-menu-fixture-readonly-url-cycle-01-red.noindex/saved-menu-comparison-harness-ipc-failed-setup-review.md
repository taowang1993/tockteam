# Saved Menu Comparison Harness IPC Failed Setup Review

**Scope:** One consumed actual positive IPC attempt only. No retry or subsequent launch is approved by this review.

**Review references applied:** Code Simplification, Security and Hardening, and Performance Optimization.

## Evidence Reviewed

- Witness source: [saved-menu-fixture-mutation-witness.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs:420), SHA-256 `8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1`.
- IPC parent fixture: [saved-menu-comparison-harness-ipc-fixture.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-fixture.mjs:121), SHA-256 `3f48a13e7926896a7b70044794b677990bcb5dbd79e5ee8e5c973b3486bc2593`.
- Child: [saved-menu-comparison-harness-ipc-child.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-child.mjs:122), SHA-256 `847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc`.
- Primary test: [saved-menu-comparison-harness-ipc.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc.test.mjs:13), SHA-256 `b2844d0ee29930849fa380f691a848fd536b005fe3012496a14a98c336c5063a`.
- Preserved execution: [exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-cycle-01-green.noindex/exec-result.json), chunk `7c0b14`, exit code 1, one test failure.
- Read-only postflight: [source-postflight-exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-ipc-cycle-01-green.noindex/source-postflight-exec-result.json), chunk `9b07f3`, exit code 0.

## Findings

1. **[P2] The mutation witness rejects the ESM loader's file URL before it can read a public module.** At line 420, the read-only `openSync` path requires `path` to be a string. The saved child failure contains the corresponding assertion and stack through `fs.readFileSync` and Node's ESM `getSourceSync`. The postflight records `firstPublicModuleLoadRejectedByUrlPathGuard: true`, `actualPublicHarnessInvoked: false`, `packageModulesImported: false`, `behaviourFailures: 0`, and `fixtureSetupFailures: 1`. The test runner reports “Unexpected IPC child disconnect” because the child exits before it can continue. This attempt therefore neither passes nor demonstrates a public-harness behavior failure; it stops during fixture setup. **Status: confirmed, open private-tooling issue.** Current confirmed findings: 1; product findings: 0.

   A bounded correction can preserve the witness boundary. Keep the `wx` mutation branch string-only and unchanged. In the read-only branch, accept only a native `file:` URL and convert it with Node's `fileURLToPath`; reject other URL schemes and arbitrary non-string objects. Run the existing absolute/canonical path check and root-membership checks on the converted path, and retain the existing native open call, descriptor registration, post-open identity validation, and tracked close path. Keep the existing `'r'` case for the ESM loader and the numeric flag mask limited to the current `O_NOFOLLOW`, `O_NONBLOCK`, and directory bits; do not add write or create flags. This avoids generic coercion and does not bypass the fixture-root mutation guard.

   Add a controlled regression that calls the wrapped read-only open with a file URL while hooks are installed, verifies the canonical path and descriptor is registered then closed, and confirms a file URL cannot reach a write-capable branch. Also check that non-file URLs, unsupported objects, and disallowed numeric flags fail closed. Do not disable the hooks around the module load.

## Cleanup And Result Classification

The saved failure is bounded and cleanup completed. The actor report shows child exit code 9 with no signal, no forced stop, no progress ACKs, removed owned listeners, and an empty temporary directory removed. The child's witness reports `failed: true`, `restored: true`, zero open descriptors, zero open file handles, and zero pending operations. Its previously receipted empty fixture root was removed; the parent fixture cleanup reports removal of its known 264-byte receipt. The postflight confirms the parent, child, and temporary paths are absent and the filesystem bindings were restored. These are cleanup facts from the saved records, not evidence that public setup completed.

## Limits

No public harness module or package module was imported, and no comparison row was produced. There is no actual harness IPC Green, no application behavior result, and no performance result. The saved attempt does not grant a retry or approve the owner-refusal case. A fresh review is needed after a focused file-URL regression and corrected source are frozen. The seven assessment controls remain false; `.3.7` and the full goal remain open.
