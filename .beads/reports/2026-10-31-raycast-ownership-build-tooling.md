# Launcher Ownership Build Tooling

This checkpoint prepares a CPU build of the repaired process-ownership source. It fixes a prelaunch finding in the inherited build supervisor; no owner, live preflight or build phase has started at this checkpoint. Product source remains `89b9a443`, with its source-verification archive at `e02151dc`.

## Finding and Repair

The inherited descendant collector treated a saved PID and second-resolution birth string as ownership. A same-second reused descendant could receive a signal after the original root had closed. A closed VM running the exact old collector and stop function reproduced the forbidden fake signal. The full mocked phase selection also reproduced identity/custody failures and 48 process censuses for 40 fake descendants.

The fresh supervisor now uses a pure custody module. It captures UID, birth, parent, PGID and an opaque session token; current signal eligibility requires a same-snapshot ancestry chain to the retained root while that root is live. Saved rows never seed signal authority after root exit. Descendants are handled deepest-first before the root, which is signaled through its actual `ChildProcess` handle. Every numeric signal rechecks root liveness, and a failed next census clears the earlier batch.

After root close, only bounded natural-exit polling remains. A surviving, changed or unknown-birth actor keeps custody unresolved and preserves the temporary directory. Group membership alone grants no authority. The census is capped at 2 MiB and 32,768 rows; captured history is capped at 4,096 actors. Cleanup uses one snapshot per bounded batch, three signal attempts and ten short natural-exit polls, avoiding per-descendant process scans. The driver pins the new custody module together with both tool files before any build mutation.

## Verification

| Gate | Result | Scope |
| --- | --- | --- |
| Exact old-source counterexample | RED: 0 pass / 1 fail | Isolated VM; forbidden signal targets only an in-memory foreign actor |
| Full mocked phase regression | RED: 9 pass / 6 fail; GREEN: 15/15 | Root reuse, descendant identity changes, unknown birth, ancestry loss, close race and census cost |
| Final mocked phase selection | 16/16 | Adds failure of a later census without reuse of an earlier signal batch |
| Independently authored identity matrix | 8/8 after two expectation corrections | Live ancestry, differing initial group/session, each identity mutation, root close, known-new lifetime, group-only rows and resource bounds |
| Node syntax | Exit 0 for all three tools | Staged Node v24.20.0 |
| Independent final review | No remaining blocker | All three review references; static review |

All process rows, signals, filesystem effects and timers in the phase regressions are synthetic. The independent custody module has no imports or operating-system effects. Its first run had six passes and two failures because the tests incorrectly expected the live root and eligible actors to be absent from `remaining`; the corrected tests require their exact presence. The implementation did not change for that correction.

The first authored phase harness also replaced the old collector with safer fake behavior. Parent review restored the exact inherited collector before execution. Subsequent harness versions use actual metadata markers, inject replacement before the fresh stop snapshot, and use empty temporary directories so unresolved ownership independently causes preservation. Every original variant and failed receipt is retained.

## Baseline and Launch Boundary

The next build baseline was independently reconstructed from the committed controls-build inventory pack and its shared-stage archive. The exact after snapshot is 82,921,839 bytes, SHA-256 `805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017`, at source head `39545c7a`. It contains 225 compiled entries, 292,383 staged entries and 3,097 original inputs. The derived gzip is 10,744,328 bytes, SHA-256 `c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970`.

The author intentionally made that released archive mode `0400`. A parent expectation of mode `0600` stopped the first preparation attempt; ownership was confirmed before the read-only input was accepted. The archive was preserved unchanged. Both failed and passing preparation receipts are retained.

The future launch must use a fresh owned root at the then-current clean commit and match current `dist`, the complete `.stage` tree and Node to this saved after snapshot before mutation. The serialized before/build/after phases must preserve source inputs, stage and Node and complete actor cleanup. Compilation of the native addon is allowed; loading it, app/native interaction, packaging/installing and changed third-party runtime execution are outside this CPU slice.

A race remains between metadata collection and a descendant's numeric signal; these snapshots do not provide atomic native process handles or process confinement. The final review records that limitation under the agreed bounded positive-PID model.

The last completed CPU product build remains `1ebf7cb3`. The full **37 groups, 131 clauses, exactly three exclusions, plus approved launcher controls** remain incomplete, including the 735.324 ms saved-menu restoration pause and GUI/native/installed/provider/human gates. Historical receipts and retired identifiers were not replayed.
