# Saved-Menu Fixture Filesystem Hook Review

## Scope and Current Status

Reviewed the current hook manager and both test files, plus the saved cycle-01 and cycle-02 RED/GREEN records. The helper is a setup-only binding manager; it does not observe file operations, assign file ownership, confine paths, clean fixtures, or certify the future builder. No code was imported or executed for this review. I applied the Code Simplification, Security and Hardening, and Performance Optimization references.

**Confirmed current findings: 0; product findings: 0. Historical fixed findings: 1.**

1. **[P2] Bound async/generator replacements passed the hook shape check.** Impact: a caller could register a bound async or generator function in a slot whose contract requires an ordinary synchronous or promise function, despite the existing `node:util` type checks. Affected path: `work/saved-menu-fixture-fs-hooks.mjs`. Fixed: the helper now also checks the replacement's function prototype, allowing ordinary functions for the sync plane and ordinary or async functions for the promise plane; it refuses bound async/generator replacements without invoking them. Verification: the boundary RED reproduced the issue (5 tests passed, 2 failed); the final combined GREEN passes 8/8 with no skips or cancellations. This was a private-helper defect, not a product finding.

## Implementation Review

- `dataRecord` rejects proxies, non-plain prototypes, symbol/unknown keys, accessor fields, and excess fields by inspecting own descriptors before mutation (`saved-menu-fixture-fs-hooks.mjs:11–24`). It does not invoke replacement callbacks during validation or verification.
- The manager has a fixed allowlist of 11 sync and 5 promise API names. It validates both override records, replacement function shape, default-object descriptors, and ESM export identity before changing either binding plane (`:39–54`). This is a useful bounded hook surface; it is not a general filesystem interceptor.
- `transition` checks every selected default descriptor and namespace export before applying any change. It changes defaults, runs `syncBuiltinESMExports`, verifies the resulting bindings, and rolls back only when each selected field remains either the exact original or installed descriptor (`:59–87`). Restore uses the same all-before-any ownership check. It will not silently overwrite a foreign replacement; if rollback cannot prove ownership it preserves the failure through `AggregateError` and leaves the manager fail-closed.
- A module-local active token rejects overlapping installs. The returned frozen handle is bound to that token. `verify()` checks live bindings; `restore()` is idempotent for a handle that has already restored, and a stale handle cannot restore over a later install because it performs no writes after its own `restored` flag is set (`:89–111`). A caller must use `verify()` for live state; `snapshot()` reports this handle’s lifecycle, not a fresh external-binding audit.
- The tests exercise static imports made before installation, dynamic imports made afterward, default objects, namespace objects, named imports, function receivers, original promise identity and rejection identity, no callback invocation by `verify`, idempotent restore, and descriptor restoration (`saved-menu-fixture-fs-hooks.test.mjs:1–205`). The manager itself never calls a supplied override.

The helper’s function checks are shape checks, not behavioral sandboxing. They reject known async/generator shapes on the wrong plane, including bound async/generator functions, but cannot prove that an ordinary sync-declared function returns synchronously. The actual override remains trusted first-party code; its wrapper body must preserve the called API’s behavior. Do not describe this manager as validating arbitrary callback behavior.

## Saved Verification

The cycle-01 RED (`saved-menu-comparison-fs-hooks-cycle-01-red.noindex/exec-result.json`, SHA-256 `8d9aeba2aeda808778ef21348317b7672a72ac35acb214b95e3042fb108f0bed`) fails the expected identity assertion because the stub did not replace the builtin binding. The same frozen test then passes in GREEN (`...green.noindex/exec-result.json`, SHA-256 `2633d95ae3eb79568392edf2dc3959978018f56f8f021428023c40de0cf15f1a`). The cycle-02 boundary RED reproduced the bound-function gap: five tests passed and two failed (the invalid-input subtest and its enclosing test). The final cycle-02 combined GREEN (`work/saved-menu-comparison-fs-hooks-cycle-02-green.noindex/exec-result.json`, SHA-256 `193a424746944145763469f39efb02b742b794fe0bf7e8c987bfdee00d2cd748`) passes all eight tests with no failures, skips, or cancellations. It covers both test files, including whole-batch refusal for malformed input and foreign sync/promise binding changes, reinstallation after restore, and stale-handle behavior. The output records three sync and four promise calls; the tiny fixture had zero bytes and was removed through the exact receipt helper. These are saved-run receipts, not fresh reruns.

The result supports only one representative method from each builtin plane (`mkdirSync` and `mkdir`) for real filesystem calls. Boundary checks inspect all selected binding identities/descriptors but do not invoke every allowlisted mutator. The suite does not exercise all 11+5 methods, actual descriptor-transition failure/rollback, `FileHandle` prototype methods, product imports, or the eventual observer.

## Limits and Next Gate

This helper intentionally permits the caller to replace global builtin methods within the process. It has no path checks and makes no claim against hostile same-process code, direct native calls, or unselected mutators. Its safety depends on the future caller using a fresh staged Node child, passing trusted replacements, pinning the loaded sources, restoring hooks before parity/timed reads, and preserving the fixture if restoration is uncertain. It does not grant cleanup authority.

No product runtime, full builder, `FileHandle` instrumentation, complete filesystem mutation witness, addon, large fixture, host-resource sampling, or performance run was reviewed or authorized by this check. The helper does not establish ownership, confinement, or cleanup authority; its only real filesystem exercise is the small `mkdirSync`/`mkdir` fixture. No tests were run by the reviewer. Verdict: no current helper blocker found. Full-builder behavior and a separate actual observer review remain outstanding.

## Reviewed Pins

- Current `saved-menu-fixture-fs-hooks.mjs`: `8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356`
- Current `saved-menu-fixture-fs-hooks.test.mjs`: `79abe1cf0ca705d3bd2e21a2bdad85c81164cc3d5006cec52db176c76ea89f10`
- Current `saved-menu-fixture-fs-hooks-boundaries.test.mjs`: `3822108086c4b4db6b8024f8c9d368810fa59bce497bf3f26550e02d6a073cdc`
- RED helper: `3bc014a9f3281d4b21e46d7130c2d5973cf19ee806f442ad23bca8aaf1de876d`
- GREEN helper: `d7f0420be1836645c60691ea53dcc9067d8f0a77308233b00ad96c8bd15b5e66`
- RED manifest: `6352b0051e18a822d0d5c0744e49864abac36dd4afcde691157001b20ea63d7d`
- GREEN manifest: `d8bef51766a3eb0d084cdccb90092196600f6d1a8951f77e4b889e42fd49ed4f`
- Final combined cycle-02 manifest: `d76f96f5eb3fb904d31c7c48ae6f7b927d706e294824ddd35272adc6d5eff7fc`
