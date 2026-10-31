# Saved-Menu Custody Terminal Controls

The current private custody controls passed **23/23**: 15 parent boundaries and eight pure child-protocol cases. All 15 small filesystem fixtures reported creator-receipt cleanup, containing 201 known files in total. The parent now bounds actor shutdown and lifecycle drainage, preserves data after abandonment, saves bounded diagnostics and withholds terminal completion if saving or verifying the result fails. No custody child CLI has been launched.

The 735.324 ms product pause remains unresolved. The full 37 groups, 131 clauses, three exclusions and approved extra controls remain incomplete. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the inherited ledger remains 277 entries / 1,057 source pins, SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. Task `tockteam-qwzg.8.13.8.1.9.2.2` stays in progress. Earlier protocol and nine-test regression evidence is committed separately at `1b712596ee2ace3225b0b246632325ff9dbbec31`.

## Genuine Regression Evidence

| Controlled Gap | RED | Identical-Test GREEN |
| --- | --- | --- |
| Missing child close leaves the outer lifecycle pending | `fa544a`, exit 1, 0/1 | `0b982f`, exit 0, 1/1 |
| Late IPC settlement removes abandoned temporary data; oversized census prevents result creation | `e8b303`, exit 1, 0/2 | `9a4895`, exit 0, 2/2 |
| Slow census calls each consume a new timeout | `df4c47`, exit 1, 0/1 | `a40e58`, exit 0, 1/1 |
| Result-write or post-save owner-check failure still prints completion | `0ae073`, exit 1, 0/2 | `d87f91`, exit 0, 2/2 |

Each RED reached its intended assertion. The cycle-04 tool output is truncated because an assertion printed a large data-URL stack. The visible assertion failures, final 0/2 counts and successful fixture cleanup remain preserved verbatim; no replacement output was fabricated or cleaner RED rerun substituted.

An intermediate combined suite passed 21/21 (`63ec7f`, exit 0), after which independent review found the result-save P2. The final 23/23 run (`e69e0a`, exit 0; zero failed, skipped or cancelled) includes both new save-failure cases. These are controlled defects in a new private preparation draft, not newly established product bugs or additions to the inherited verification ledger.

## Bounded Cleanup

The parent coalesces actor shutdown into one promise. It uses only the actual child handle for root signals and only freshly eligible descendants from the existing custody helper while that root remains live. Retained PID history alone supplies no signal authority. A missing or changed identity prevents success.

Actor shutdown has one 16,000 ms monotonic budget. Census command timeouts, delays, close waiting and later inspection census calls use the remaining budget. The synthetic slow-census RED made 22 cleanup/final queries; GREEN made four and recorded exactly 16,000 ms on its fake clock. This is a cooperative bound around trusted first-party operations, not a hard kernel/filesystem preemption guarantee or measured wall-clock performance claim.

After actor shutdown, one coalesced lifecycle drain waits at most 2,000 ms. A timeout permanently marks the lifecycle abandoned. Further progress writes and temporary-folder removal are refused. If the actual child handle still lacks close confirmation, the parent disconnects/unrefs that handle, preserves uncertain temporary data and reports failure. The inert child's own disconnect/fallback behavior remains unverified until the separate real small run.

The missing-close fixture releases only its own fake EventEmitter after observing the parent boundary, then drains its simulated continuation before harness teardown. A separate late-IPC fixture confirms actor shutdown first, holds a work callback through abandonment, releases it after the terminal report and checks the temporary folder still exists. Thus confirmed actor absence alone cannot authorize removal after abandonment.

## Bounded Evidence and Terminal Acknowledgment

Actor diagnostics retain at most 64 rows per collection, bounded command/session/birth/reason text, original collection counts and SHA-256 digests. Command byte counts and full-command digests survive text truncation. The oversized fixture supplies 120 fake unknown-group members with 6,000-byte commands; the saved report retains the total and digest with bounded selected rows. This is a representative admitted large census, not exhaustive coverage of every maximum-size cross-product.

Failure projection reads known own data fields without invoking proxies, getters, coercion or arbitrary serialization. Its shared budget is 8,192 message characters and 128 detail nodes, with bounded depth and aggregate entries. The lifecycle still retains original error references internally. The raw report is limited to 512 KiB, with a smaller row fallback and explicit truncation markers. These controls do not freeze or bound arbitrary original error graphs.

A saved report has `completionAssessmentOnly:true`: its `complete` field assesses the operational stages before its own save and cannot certify that save. Terminal stdout separately reports `resultSaved` only after the exclusive write and following owner check succeed. Either failure forces terminal `complete:false`, retains a bounded `resultSaveFailure`, and exits 1. A post-write failure preserves the written assessment; it does not rewrite the failed evidence to look successful. Consumers must join the saved assessment, terminal acknowledgment, actual zero exit status and cleanup evidence.

The result-write fixture confirms otherwise successful simulated child cleanup but no result file. The post-save fixture preserves the written operational assessment while refusing terminal acknowledgment. Both reached the original misleading completion assertion in RED and passed unchanged in GREEN.

## Final Frozen Scope

The current parent is SHA-256 `a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701`; the child is `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec`; the controlled adapter is `b850a8765314a2e68fa780683c1d4395316828b7fa754195ca44b4f252aa5609`. Final manifest `0b2a0fde84169c65364fcc267b42b4ed8996332c6c1e55f076799b7e154b5aca` pins 20 source/test files.

All selectors used the exact staged Node 24.20.0 arm64 runtime, ABI 137, V8 `13.6.233.17-node.53`, already pinned at SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The command used a minimal environment with HOME preserved, compile cache disabled, TAP reporting and `--test-concurrency=4`. It selected the eight exact files: parent primary, parent boundaries, shutdown, terminal boundaries, cleanup budget, protocol primary, protocol boundaries and result-save tests under `work/saved-menu-custody-controls-coverage-02.noindex`.

The parent adapter replaces process, census, spawn, signal, resource, clock and progress bindings. Its PIDs are fake metadata, never actual OS targets. Its source-injected timer seam accelerates only the controlled timeout cases. The program URL is supplied by the adapter, so the suite does not prove actual frozen-entry loading or live OS ownership.

Filesystem operations are real but confined to fresh small creator-owned roots. Expected bytes and full file identities are sealed after completed known writes, before injected failures. Separate harness receipts govern teardown. The final diagnostics show seven 13-file roots, seven 14-file roots and one 12-file root, all removed. Root verified those 15 diagnostics and 201 known files directly from the saved `e69e0a` receipt (`09c556`, exit 0). Unexpected entries or identity drift would preserve data instead of authorizing deletion.

## Review and Remaining Gates

Root and independent review applied Code Simplification, Security and Hardening, and Performance Optimization. The earlier follow-up review `a25319a8…` records the late-removal and oversized-report findings before their fixes. Review `dd893744…` preserves the result-save P2 found after 21/21. Final addendum `27f4dc28b18fed69d5ad1c575ed5f8e0f8d1fbce8271ef4e8727a52ce382ba00` checks the exact cycle-06 fix and 23/23 receipt and records **zero current confirmed findings for these controlled sources**. No actual child or host process/resource probe was performed by those reviews.

A creator-owned preparer, external runtime/module hash checks before evaluation, a fresh resource decision on the actual target volume and an independent small-run review are still required. Then the real success, exit-7 failure and watchdog phases must separately prove live identity capture, actual close, final actor absence and temporary-root cleanup. No historical or fake PID may substitute for those proofs.

No actual preparer, custody child, native addon, large fixture, benchmark, product build/package, application, GUI, installed or provider/account verification occurred in this checkpoint. The three small phases are not performance comparators. The large comparison remains NO-GO until a separate launch review. All broader acceptance and full-goal completion flags remain false.
