# Raycast Cache Admission and Publication

## Scope and Result

`tockteam-qwzg.8.2.8.8` continues the owner-approved native Cache source gate. The expanded Tinycast `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9` / API `2.0.3` compatibility goal remains open. This report does not accept the whole Cache, packaged rollout, installed runtime, broader SDK, or release.

Fresh exact-runtime regression: **173 passed, 0 failed, 0 cancelled, 0 skipped, 0 pending**. This comprises 88 native Cache checks and 85 existing focused checks; 17 checks were added in this continuation. The native fixture setup was extracted into `tests/fixtures/user-raycast-cache.ts` so the original durable suite stays below 1,000 lines.

## Confirmed Findings

Total confirmed findings in this continuation: **1**, fixed and verified.

1. **[P2] Reject Impossible Metadata Before Filesystem Effects.** In `src/user-raycast-cache.ts`, a prospective canonical metadata overflow was checked only after staging a value. An otherwise admitted 523,518-byte current view rejected the new write, but unnecessarily published allocation intent and retained a payload as work. The failing public Cache assertion demonstrated the changed allocation bytes. The fix preflights prospective current and previous metadata, including worst admitted creation identities/timestamps, before cleanup, directory creation, or candidate allocation. The same assertion passes with the metadata database, allocation record, payload inventory, legacy data and callbacks unchanged. Separate maximum-width previous-snapshot checking establishes that its bounded 256 records fit the independent 512 KiB allowance.

The earlier interrupted-Unicode finding remains separately recorded in `2026-10-05-raycast-cache-failure-boundaries.md`; it is not counted again here. Fixture calibration failures are not product findings.

## Native Versus Injected Evidence

- **Actual Native Page Exhaustion:** A first-party valid fixture fills the real metadata database to 512 pages / 2 MiB, with zero freelist pages. A subsequent Cache set fails with SQLite error 13 (`SQLITE_FULL`), not a manufactured exception. Current and previous references, legacy bytes and callback history remain unchanged; only a receipt-proven staged candidate remains charged to work. The native journal stays within 3 MiB; no WAL, SHM or disk temporary file appears. Padding is fixture-only JSON whitespace, not a production schema or quota change.
- **Nine Actual Process Interruptions:** Separate owned writers are stopped and killed at root, database, journal, allocation, owner-receipt, namespace, custom-parent and initialization-before/after-commit boundaries. Unreceipted creation remains untouched and returns `Cache Needs Owner`. A complete owner receipt permits explicit initialization; a known committed initialization remains visible without replaying the dead writer's callbacks.
- **Native Initialization Recovery Limit:** Before-commit initialization restart can remove the previously known native journal before TRUNCATE is configured. The resulting `Cache Needs Owner` is the approved stop, not successful automatic recovery. The journal is never recreated or adopted; later mutations stay stopped and legacy/value/receipt state is preserved. This is process-interruption evidence, not power-loss durability or arbitrary-crash availability.
- **Two Actual Concurrent Publication Cases:** A cooperating writer publishes intent or payload while another process holds its native read transaction. The reader detects changed allocation publication and returns bounded `Cache Busy`, not a stale inventory result. After writer termination, an explicit reconciliation/retry preserves prior data and emits only the subsequent live writer's event.
- **Three Injected System-Boundary Sync Failures:** Payload sync, cleanup-directory sync and finalization sync exceptions exercise error handling. Pre-commit failures preserve visible data and emit nothing; known post-commit finalization failure reports `committed: true`, preserves the committed value and delivers its event. These checks are not real device/fsync failures.

The full fresh run also retains prior LRU/mask/counter/Unicode/reserve/ownership/schema/native-settings/hot-journal/command-isolation coverage. The configured 250 ms remains a per-native-wait timeout, never an end-to-end deadline.

## Exact Verification

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-durable-cache.test.ts tests/user-raycast-cache-admission.test.ts tests/user-raycast-cache-publication.test.ts tests/user-raycast-cache.test.ts tests/user-raycast-storage.test.ts tests/user-raycast-install.test.ts tests/user-raycast-action-aliases.test.ts tests/user-raycast-environment.test.ts tests/user-raycast-launch.test.ts
pnpm exec tsc --noEmit
git diff --check -- src/user-raycast-child.ts src/user-raycast-manager.ts src/user-raycast-storage.ts tests/user-raycast-storage.test.ts
```

All exited 0. Untracked source/tests were also checked for final newlines and trailing whitespace. Runtime: Node 24.20.0, SQLite 3.53.4; runtime SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The public API bundle at this gate remains `527f0a76b8efb764fb27229244c84483907bb6e463707bbbbfaeefbca9b6549c`, with only `node:crypto`, `node:http`, and `react` external; SQLite remains private. All three review references—simplification, security/hardening and performance—were applied. No dependency, pin, allowlist, data format, quota or repair-policy expansion occurred.

Exact source hashes, red/green results, commands and process/custody proof:

```text
/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/native-source-gate-proof.json
```

Full regression output:

```text
/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/full-native-source-regression-return.json
```

## Custody and Open Gates

The latest custody check matches 1,894 protected filesystem tuples. Another 646 tuples changed under the peer's TockTutor work and are recorded separately, not counted as unchanged. The peer confirmed that its nested recursive build also regenerated `plugins/ui/lib/index.js` with identical bytes outside its listed destinations; this is acknowledged writer attribution, not retroactive fence expansion or SDK acceptance. No peer path was restored or overwritten.

All 134 recorded process groups and nine wrapper PIDs are absent; the temporary fixture directory is empty. HEAD remains `41bee1024197498ee72003fc43717959c2c72b22`; the index is empty. This lane ran no shared product build, stage, display, commit or push. The peer's display fence remains separate.

Broader native-branch reconciliation, fresh final review and coordinated product/installed verification remain open. The full finite SDK/component/native/menu/PKCE behavior ledger and real-command matrix still require their own implementation and acceptance evidence. No real accounts, credentials, Keychain, clipboard, OS input, unapproved third-party code or Raycast URL-handler takeover was used.
