# Stable Cache Recovery Record Review

## Verdict and Scope

**Needs Attention Before Native Implementation.** The owner authorized planning and isolated checks, not enabling a new cache or approving the proposed cleanup/error-policy changes.

**Total confirmed findings: 4 — two unimplemented design gaps and two isolated-prototype defects. Confirmed implemented SDK/product bugs: 0.** Environment/setup failures and unverified native checks are not findings. All three review references were applied: code simplification, security/hardening, and performance/operability. This is parent self-review, not a fresh independent-subagent review.

Reviewed amendment:

```text
/Users/taowang/projects/tockteam/.beads/plans/2026-10-05-raycast-cache-allocation-record.md
```

Final amendment SHA-256: `e957789df5fc24929478825ad05454d9831698e8789a239eead111a60dce3051`.

Original Cache plan remains unchanged at SHA-256 `35c3e85468737938abafec79a324ec2ee7df31f281ab75b10bfd3257946fb09e`. The historical compatibility ledger, committed foundation and peer-owned UI work were not rewritten by this review.

## Findings, Highest Severity First

1. **[P1] High — A replaced allocation record needs a new durable ownership proof.**
   - **Impact:** accepting a replacement solely by filename, plausible JSON or a checksum could adopt unexpected content; relying on the old inode rejects even ordinary replacement. The mutable bookkeeping file needs a concrete ownership/publication strategy before filesystem deletion or recovery can be trusted.
   - **Affected path:** `.beads/plans/2026-10-04-raycast-fuller-cache.md:90`; amendment `2026-10-05-raycast-cache-allocation-record.md:19` and its stable-file section.
   - **Status:** unimplemented design gap. Proposed external creation anchor plus fixed-inode two-copy file; isolated checks demonstrate normal inode retention and reject identical content on a replacement inode. **Not a production fix or native acceptance.** The original experiment observed inode `341376866` becoming `341376867` after normal fsync/rename.

2. **[P1] High — Later cleanup batches can erase earlier rollback proof.**
   - **Impact:** with several 64-file batches in one native transaction, a record containing only the latest batch cannot explain earlier unlinks after SQL rolls back. Dropping those missing registry rows by guess would weaken integrity admission; pretending all orphan cleanup recovered would be inaccurate.
   - **Affected path:** `.beads/plans/2026-10-04-raycast-fuller-cache.md:90`; amendment `2026-10-05-raycast-cache-allocation-record.md:82–84`.
   - **Status:** unresolved design gap. Proposed one cumulative batch per transaction and an explicit cleanup-only/retry outcome when another is needed. This deliberately changes retry/metadata policy and requires approval and native fault tests. It is **not implemented**. Two alternating copies alone are not an unbounded cleanup history.

3. **[P1] High — The first prototype silently overwrote a damaged inactive copy.**
   - **Impact:** a checksum-valid older copy does not attribute damage in the other range to our interrupted write rather than an external edit. Automatically rewriting that range could erase unexplained bytes.
   - **Affected path:** isolated `/tmp/tockteam-cache-stable-record-20261005.noindex/prototype.mjs:76`; amendment `2026-10-05-raycast-cache-allocation-record.md:56`.
   - **Status:** **fixed in the isolated prototype and proposal only**. Added a failing no-repair assertion; it produced `Missing expected exception` before the fix. Publishing now requires two valid admitted copies; a damaged range is preserved and reports Needs Owner. The valid older copy is only a read-only investigation candidate, not write/cleanup/get-upgrade authority. Fresh final checks pass. Native handling remains unimplemented.

4. **[P2] Medium — The first prototype allowed extra nested metadata fields.**
   - **Impact:** valid checksums could carry unapproved fields inside candidate/operation objects, undermining the filesystem-only schema and making a supposedly bounded record less meaningful.
   - **Affected path:** isolated `/tmp/tockteam-cache-stable-record-20261005.noindex/prototype.mjs:14–20`.
   - **Status:** **fixed in the isolated prototype only**. Extra nested candidate and operation fields now fail before file writes. The added assertion failed with `Missing expected exception` before strict field-set validation; final checks pass. This is not a verified production/native schema.

## Threat Model and Simplicity

The boundary is trusted-local child code consuming filesystem/receipt facts; the assets are old user data, current/previous cache payloads and attribution of files eligible for deletion. Abuse cases include placing a foreign file at the allocation path, copying valid record bytes into a different inode, adding unexpected schema fields, or corrupting a range and having cleanup mistake that for authorized interrupted work.

Checksums establish byte consistency, **not ownership**. The external root/ancestry/creation anchor remains mandatory. The proposal does not provide atomic fd confinement, protection from arbitrary trusted same-UID races or an OS sandbox.

No dependency, custom mutation lock, second database, index-publication journal, background worker or production framework was added. The stable record is specialized allocation bookkeeping; SQLite would remain the only data-index publisher. Its extra format complexity is justified only if native integration proves the required invariants. No speed or 250 ms whole-call claim is made.

## Fresh Verification

Exact executable: packaged Node **24.20.0**, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

```sh
env -u NODE_OPTIONS -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 \
  .stage/node-runtime/bin/node \
  /tmp/tockteam-cache-stable-record-20261005.noindex/prototype.mjs
```

Final result: **9 check groups passed, 0 failed**, including the two failing-first prototype fixes. The file remained **65,536 bytes**; each copy is limited to **32,764 bytes**. The largest tested bounded 64-cleanup-plus-candidate/two-directory record was **26,251 bytes**, not a claim about every future production schema. Replaced/linked/wrong-size files were rejected without changing their bytes/identities; counter exhaustion and invalid/oversized input failed before writes.

Final proof root PID **60086** exited; `kill(pid, 0)` returned ESRCH and there were no descendants. Earlier completed prototype root PIDs **59708** and **59959** were also verified absent. No SQLite import, GUI, provider, account, credential, Keychain or user-data access occurred.

```text
/tmp/tockteam-cache-stable-record-20261005.noindex/strict-final-source-return.json
```

Prototype SHA-256: `0ae4e033e19d199e3d76c15424037ee1b88389ecb9d8ee3e1f5b9bdd55c945d7`.

```text
/tmp/tockteam-cache-stable-record-20261005.noindex/no-repair-red.log
/tmp/tockteam-cache-stable-record-20261005.noindex/nested-schema-red.log
```

`pnpm exec tsc --noEmit` and scoped `git diff --check` passed after the final proposal/prototype changes. These commands do not prove the native backend, which does not exist yet.

The public control slice separately passed **81 focused tests** and retained the public bundle’s exact external imports (`node:crypto`, `node:http`, `react`). Its fake provider proves option validation/delegation and a forwarded read-only instance path, **not a real cache directory**.

```text
/tmp/tockteam-cache-controls-20261005.noindex/green-source-return.json
```

The real larger-value test remains assertion-level **RED** at `Invalid extension storage value`; its owned process group **57965** stopped. That regression describes unfinished functionality, not an unexpected newly introduced bug.

```text
/tmp/tockteam-cache-native-20261005.noindex/red.tap
```

## Unresolved or Unverified — Not Additional Findings

- Owner approval of this exact format, damaged-copy outcome and cleanup-only/retry policy is pending.
- The root receipt’s maximum ancestor/path encoding plus the additional allocation identity still needs a bounded 32 KiB proof.
- The complete production field schema, directory-creation intent shape and partial-payload checks remain unimplemented.
- A valid older copy is not a joint filesystem/SQLite snapshot. Bounded publication recheck and actual concurrent native readers/writers require integration tests.
- Simulated prefix interruption is not power-loss or hard-kill durability proof.
- Native schema/page/temp/journal settings, C/P/W transitions, metadata rollback after unlink, operation-ID ambiguity, recency, eviction, masks, subscribers and get/recovery races remain required.
- The prior native safety result still requires **Needs Owner** after known recovery removes the receipted journal; no recreation/adoption is authorized.
- Installed, release, provider, Store and full SDK compatibility acceptance remain open. UI screenshots and peer commits are not Cache evidence.

## Custody and Next Decision

Peer’s quote checkpoint `41bee1024197498ee72003fc43717959c2c72b22` has parent `09c1675e`; its scoped Git/index lease was returned, index empty. No SDK file or former tooltip changes were staged by that checkpoint. This lane has not saved its new API/test/proposal/report changes or pushed.

At this review checkpoint, the next decision was approval of the exact amendment, especially the one-batch cleanup/retry change. `.8.2.8`, `.8.2.8.4`, `.8.2.8.5`, `.8.2.8.6`, full compatibility and acceptance gates remained open.

## Post-Review Approval and Additional Checks

The owner subsequently selected **Proceed with Reviewed Revision (Recommended)**. This conditionally approves the exact amendment SHA-256 above, including the stable externally anchored file, two-copy format, damaged-copy Needs Owner outcome and one cumulative 64-file cleanup batch per transaction with cleanup-only commit/retry. Native integration and safety checks remain required before enabling. The amendment and its historical review findings were not rewritten; approval is not implementation, acceptance, save or push authority.

Four additional isolated filesystem check groups passed: hard-linked allocation file, unexpected mode 0640, same-name replacement of its root directory with byte-identical record content, and individually damaged prefix/separator/footer framing. Every rejected case preserved the unexpected bytes, identities and permissions; neither read nor publish repaired or adopted it. These checks add no confirmed findings. **The cumulative prototype result is 13 check groups passed, 0 failed; confirmed implemented SDK/product bugs remain 0.**

An optional Luna fixture helper could not start because the installed Pi host lacks components required by its background launcher. Failed launch ID: `a69d06bd-821c-4d77-878d-1f556da0315f`; status lookup reported no async run and zero active children. This is a tooling/setup failure, not an SDK finding. No child ran. The parent stopped that lane, preserved the partial diff and file custody, then obtained the owner's explicit **Continue Directly (Recommended)** approval before running the prescribed checks directly. No alternative agent runner, Pi changes, package installation or worktree was used.

```sh
env -u NODE_OPTIONS -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 \
  .stage/node-runtime/bin/node \
  /tmp/tockteam-cache-record-fixtures-20261005.noindex/prototype-extra.mjs
```

This copied fixture script ran under the same exact Node 24.20.0/runtime SHA-256 recorded above. Its SHA-256 is `94a787f989d73bcc95324b66a1ea1752abcd422eb6cf633ae66a8eee123f8cd7`. Root PID **62900** exited and was verified absent with ESRCH; there were no descendants. The original prototype SHA-256, seven protected source/plan/report tuples, HEAD `41bee1024197498ee72003fc43717959c2c72b22` and empty index were unchanged by the fixture run. This report addendum was written afterward by its owning lane.

```text
/tmp/tockteam-cache-record-fixtures-20261005.noindex/direct-source-return.json
/tmp/tockteam-cache-record-fixtures-20261005.noindex/lane-failure-state.json
```

The five focused Cache/storage/install/action-alias/environment suites were rerun with the exact packaged Node: **81 passed, 0 failed**, with no cancelled or skipped tests. The first proof wrapper expected TAP, but Node selected its spec reporter; that wrapper assertion was a report-format/setup mistake, not a behavior failure. The original status-zero result and actual spec counts were validated without changing or rerunning the tests. All **77 recorded owned process groups** and the wrapper were verified absent with ESRCH. Public API bundle externals remained `node:crypto`, `node:http`, `react`. Fresh `pnpm exec tsc --noEmit` and scoped `git diff --check` passed.

```sh
env -u NODE_OPTIONS -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 \
  .stage/node-runtime/bin/node --test \
  tests/user-raycast-cache.test.ts tests/user-raycast-storage.test.ts \
  tests/user-raycast-install.test.ts tests/user-raycast-action-aliases.test.ts \
  tests/user-raycast-environment.test.ts
pnpm exec tsc --noEmit
```

```text
/tmp/tockteam-cache-record-fixtures-20261005.noindex/fresh-regression-source-return.json
```

No SQLite import, native backend, filesystem Cache wiring, GUI, provider, account, credential, Keychain or user-data access occurred in this follow-up. The native larger-value test remains RED. Complete production schema/root-receipt bounds, native reader/writer consistency, recovery, C/P/W, quotas and callbacks remain unverified; the backend and full SDK/installed/release acceptance remain open. No source file was changed by this follow-up; earlier public controls and the planning/review work remain unsaved.
