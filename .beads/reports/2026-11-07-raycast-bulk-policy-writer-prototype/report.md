# Bulk Policy Writer Prototype

The first private prototype behavior passed a genuine RED/GREEN cycle. The original tracker completed a1MiB Buffer write, byte/hash/mode receipt verification, seal/restoration and creator-receipt cleanup, then failed only because it had not called the policy before payload transfer. The same test source passed with the new private witness: one wx writer callback at size0, exact payload receipt, restored ordinary read with no further callback, zero retained resources, restored bindings and removed root. Both actual tool terminals were observed: baseline1 and GREEN0; neither run was retried.

The test source was7687B/SHA6125f6eb38940da5a9c0709709bfc9f551e01ddbba6f3caaf3469f80b89af9a6 for both runs. Each used one fresh1MiB file, a pure recording setter and two passing resource samples. No native addon was compiled, loaded or called. The original witness and product source remain unchanged.

## Implementation

The new private witness46289B/SHAdacd89a49f0803994dcf38cc2e5424311191a8fb8becfcdd4d4504aee5804eef carries planned Buffer length through the existing write frame and calls the trusted synchronous setter before its newly created writer FD returns to Node. It checks the retained FD against creator device/inode/UID, selected metadata, regular type, exact0600 permissions and nlink1. A setter failure closes only that unreturned FD through the existing cookie check; the failure/close branches still need focused tests.

Policy counters and running digest use a separate policySnapshot method. The original snapshot schema, mutation epoch, event digest and receipt authority are preserved. Large path strings are refused before the original native write. The setter must return undefined synchronously; the Promise observer is not a drain barrier for a violating callback.

## Review and Limits

Current exact-source and bounded-launch reviews applied simplification, security/hardening and performance perspectives, with0 material findings. An earlier source-only launcher review found1 acceptance gap: status1 alone did not prove the intended failure. That version was never run. The corrected launcher requires the specific assertion and complete lifecycle/removal/resource evidence; all other failures refuse classification.

Only before-bulk-Buffer-path-write behavior is proved here. Numeric-FD writes, internal/receipt readonly policy, rename proofs, promise refusals, policy-ledger compatibility and failure/close custody tests remain unfinished. The next read-path test is source work in a separate fresh-process file. No full-owner integration, actual bulk native policy, changed-treatment setup or benchmark is approved by this result.

The full64-menu comparison, historical735.324ms Node gap, broader native/installed/provider/human acceptance and full37-group/131-clause objective remain open. Command/cache effects, memory benefit and performance gain are unevaluated. Earlier strict failures and retired actors remain untouched.
