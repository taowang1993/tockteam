# Saved Menu Fixture Mutation Witness Directory Reuse Review

## Verdict

**Current findings: 0. Product findings: 0.** I reviewed the pinned directory-reuse draft at SHA-256 `770da208059634398c65cc464726ee0ce4d924fa36fc15eea0be24c01cc3e611`; it is byte-identical to the implementation captured by the final regression manifest. All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. The earlier rotation review remains scoped to its pinned source SHA `1c327cea74bcc6ff68df6cf8b344503e9355dd2be8cc43e45a3f5eda510f778d`.

This slice supports non-recursive synchronous `mkdirSync` on a previously witnessed directory. It does not establish recursive mkdir or asynchronous filesystem behavior, public setup, full-builder execution, actor custody, native-addon use, large-fixture behavior, or performance.

## Implementation Review

The change is localized to `mkdir` in the [pinned implementation draft](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness-directory-reuse-implementation-draft-01.mjs:175). It validates the path and options, checks the parent chain, and looks up the exact target in the witness map. Only a known directory follows the reuse path. That branch verifies the node, calls the captured native `mkdirSync`, catches only `EEXIST`, verifies the known directory again, and stores the original error. The common `mutation` wrapper returns normally, so this expected refusal does not latch the witness as failed; the original native error is rethrown after that wrapper. A successful native call for a path already recorded as a directory is treated as an invariant failure. Other native errors and post-check errors remain inside `mutation` and therefore latch failure.

For an untracked target, the normal creation path still requires an absent path and available capacity, then verifies the created directory before adding it to the map and counters. Unknown children are not adopted: ancestor validation compares directory listings with recorded child sets. A known file is not accepted as a directory. This keeps the special case small and preserves the original native error shape without weakening the ordinary failure fence.

The added control flow is proportionate to the behavioral distinction: “this witnessed directory already exists” is a normal native refusal, while unexpected errors still mean the witness can no longer certify the tree. The branch does not scan the whole map; its work is bounded by ancestor depth and the target directory’s immediate child set. No performance comparison was run or claimed.

## Saved Verification

The focused historical RED (`cycle-01-red.noindex/exec-result.json`, chunk `53ba82`, exit 1) is expected feature evidence: the earlier helper rejected the existing root before it could preserve native `EEXIST`. The same selector passed after the change (`cycle-01-green.noindex/exec-result.json`, chunk `15911f`, exit 0, 1/1).

The final saved regression root is `work/saved-menu-comparison-mutation-witness-directory-reuse-regression-01.noindex`. Its manifest pins the implementation, selector, prior source/descriptor/rotation/removal tests, shared helpers, saved-state helper, preparer, FileHandle reference, and staged Node. The external preflight (`external-preflight-exec-result.json`, chunk `34e127`, exit 0) reports all 16 pinned inputs verified. The saved final execution (`exec-result.json`, chunk `bfcb13`, exit 0) reports 10/10 tests, with no failures, skips, cancellations, or todos.

The directory-reuse case verifies native `EEXIST` for both the witnessed root and a witnessed child, including native error name, code, syscall, path, and lack of a wrapper-added `cause`. It checks that the refusal leaves `failed` false, does not double-count directories, preserves the existing directory identity, permits a later new child creation, and keeps descriptors and bindings restored. The final saved output records cleanup for each temporary fixture root. I did not rerun tests or filesystem operations.

## Remaining Limits

The proof covers empty root/child reuse plus the surrounding existing synchronous source, descriptor, rotation, and removal selectors. Recursive synchronous creation, reuse of populated directories, promise-based `mkdir`, and asynchronous filesystem behavior are not established here. The witness is not a general same-UID filesystem sandbox; concurrent external path changes and full-builder integration remain outside this slice. Native-addon, large-fixture, and performance gates remain unverified, and the broader goal remains open.
