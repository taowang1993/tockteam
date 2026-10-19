# Root Background Refresh Status Source Checkpoint

Saved at `39b8e68641d3e9f388178bfcc63f608973eaab0a` over `41cafa19`. This is progress on `tockteam-qwzg.8.14.11.5`; the issue and full compatibility goal remain open.

Eligible no-view commands now show Background Refresh On, Off or Unavailable in ordinary and fallback results. On uses one dot; Off dims the same dot. A failure shows a warning with a native error title and accessible description. Only an explicitly marked, non-button error image can keep that title; ordinary button hints remain suppressed. Compact/detailed selection and execution behavior stay covered.

The installation inventory reads refresh state alongside its already authenticated bundle snapshot. Search reuses that safe summary without a second bundle read. Private inputs, context, revisions and stored error text do not reach results. Both Settings and root results normalize any stored error to the fixed generic failure text without changing the sidecar bytes. Unreadable optional state warns only eligible commands and does not hide the command list.

Manual admission and finalized manual/scheduled outcomes request a root index rescan even if the command never changes metadata. The source proves fresh subsequent searches, not automatic repaint of an already-open palette. Observer failure cannot veto a command or restart a timer.

Parent final checks: **27/27 focused, 87/87 related, typecheck exit 0**. Independent review: **25/25**, all **17 frozen hashes matched before/after**, and all three simplification/security/performance references applied. Existing shared button-hint tests passed **7/7** under Vitest. Production launcher CSS compiled in memory from the actual source list and emitted dot, dimming, warning color and size utilities. Counts overlap and are not added.

Exact final Node arguments (the owned runner is `.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs <label>`):

```text
raycast-root-refresh-focused-v2-20261019 --test --test-concurrency=2 --test-timeout=30000 --test-reporter=spec tests/user-raycast-root-search-main.test.ts tests/user-raycast-root-refresh-search.test.ts tests/user-raycast-root-refresh-main.test.ts tests/user-raycast-root-refresh-contract.test.ts tests/launcher-root-refresh-renderer.test.ts tests/user-raycast-mixed-refresh-scheduler.test.ts tests/button-hints-error-tooltip.test.ts
raycast-root-refresh-related-v2-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/user-raycast-installed-inventory.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-fallback-search.test.ts tests/user-raycast-refresh-settings.test.ts tests/user-raycast-refresh-settings-main.test.ts tests/user-raycast-no-view-refresh-main.test.ts tests/user-raycast-no-view-refresh-main-boundaries.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/launcher-actions.test.ts tests/launcher-contract.test.ts tests/launcher-renderer-build.test.ts
raycast-root-refresh-types-v2-20261019 node_modules/typescript/bin/tsc --noEmit --pretty false
raycast-root-refresh-status-independent-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-root-refresh-contract.test.ts tests/user-raycast-root-refresh-search.test.ts tests/user-raycast-root-refresh-main.test.ts tests/launcher-root-refresh-renderer.test.ts tests/button-hints-error-tooltip.test.ts tests/user-raycast-mixed-refresh-scheduler.test.ts
```

Pinned Node is v24.20.0, SQLite 3.53.4, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The companion JSON retains exact manifests, source/log hashes, raw-log counts and actual terminal exit evidence. The root receipt itself has no exit code.

## Confirmed Findings

**Total confirmed pre-save findings: 4. All four are fixed; zero unresolved confirmed findings.** These were found while developing this checkpoint, not newly discovered shipped defects.

1. **P2 — Valid arbitrary persisted error text could reach root results and Settings, including native error titles.** Affected path: `src/user-raycast-install.ts`. Fixed; generic failure normalization with valid-private-text RED/GREEN and unchanged sidecar bytes. Reported by independent review.
2. **P2 — The shared button-hint policy suppressed the new error tooltip.** Affected path: `src/launcher.ts; plugins/shared/button-hints.ts`. Fixed; narrowly marked non-button error image keeps a native title; ordinary button hints remain suppressed. Reported by parent integration acceptance.
3. **P2 — A second full bundle authentication doubled measured root indexing cost in the eight-install fixture.** Affected path: `src/user-raycast-launcher-search.ts; src/user-raycast-install.ts`. Fixed; safe status comes from the existing authenticated inventory snapshot; before/after fixture timing retained. Reported by parent performance audit.
4. **P3 — Off initially used two dots instead of a dimmed version of the same single dot.** Affected path: `src/launcher.ts`. Fixed; explicit single-dot RED/GREEN in compact and detailed layouts. Reported by parent reference acceptance.

Fixture corrections are separate from product findings; see the companion JSON. Valid public RED/GREEN checks cover contract publication, missing status, same-inventory admission, single-dot Off, final-history notification, actual tooltip preservation and valid private-error redaction.

## Timing and Custody

The initial eight-install fixture measured current root indexing at 41.67 ms cold / 41.79 ms with history, compared with its saved-provider baseline at 21.30 / 21.07 ms. After removing duplicate authentication, the final exact-source probe measured current at 25.53 / 25.94 ms and saved-provider baseline at 24.25 / 25.70 ms. Both final provider variants use the current Install implementation. These three-sample alternating measurements are descriptive, not a maximum-roster or real Desktop guarantee. All bundles were inert 4MiB comments and never imported. Before/after hashes and identity-verified private-root cleanup are retained for each probe.

The one-time finalizer inspected **49 current-checkpoint receipts**, obtained **279 ESRCH checks** for recorded wrappers/root/child groups, and confirmed **115 journaled fixture roots absent** with removal diagnostics. It did not recheck prior checkpoint PIDs. A complete descendant PID journal was not captured; this is bounded recorded-process/group evidence. No GUI process was started.

All **500 current source pins**, the reference hash and **37 unique requirement IDs** match. The ledger keeps the goal active and both completion/audit flags false.

## Remaining Acceptance

Enable/Disable result actions and one-shot Refresh Now are still required. Refresh Now must preserve default/explicit Off, use only saved inputs or valid defaults, share the existing scheduler/Owner lane and keep foreground priority, deadlines/currentness and full retirement. It must not turn a cold default into a saved Off or implicit On choice.

Browser paint/hover, exact geometry, screenshots, assistive technology, native/Electron/signed/installed composition, real commands and human acceptance remain unverified. Tool metadata exposes no supported extended-display guard or owned CDP. This is capability absence, not a physical-display inventory. No browser/raw/headless/external-runner/user-app fallback or screenshot publication occurred.

No full-root test, product build/stage/install, installed smoke, native/account/clipboard/Keychain/OS-input operation, third-party execution or push occurred. The installed app is unchanged; after the later permitted build/install, start or restart Electron to see the UX change. Full 37-group compatibility acceptance remains open.

Companion proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-19-raycast-root-refresh-status.json
```
