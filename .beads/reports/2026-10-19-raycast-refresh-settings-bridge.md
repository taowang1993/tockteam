# Background Refresh Settings Bridge — 2026-10-19

Source commit: `4737bdafba618d830d0772c234c87b2b4e2bd891`, over mixed scheduler `2da7c8d7`. The existing selected-installation state and mutation bridge now support per-command background refresh settings. This is Host and public-contract wiring only: the visible Settings controls, launcher indicators/actions and Refresh Now remain unwired.

## Behavior and Boundaries

The selected installation exposes only built no-view commands with valid intervals and supported input/title metadata. Each row contains its command/title, interval, saved on/off state, whether a first manual run is needed, and optional last-run/error. The array is bounded to 128 unique commands and 256 KiB; its data-only exact shape rejects unknown keys, accessors, invalid text/times and private fields. Saved arguments/passwords, launch context, fallback text, filesystem paths and private run revisions remain on the Host.

Cold reads create no state and import no command. Globally disabled installations remain manageable, preserving the saved command choice. Corrupt optional metadata is preserved and yields a separate generic settings error, while installation management and normal launch information remain available. Commands needing inputs must be run once before their refresh can be enabled.

Enable/disable uses the existing mutation channel and preload operation, with exact selected opaque installation ID, digest and command. Wrong-kind, missing, unbuilt, no-interval, stale and input-incomplete targets are rejected before teardown. The existing shared scheduler and Owner retire fully before publication; caller and selected target are rechecked after waits. Explicit off survives future manual runs. A failed or abandoned change reconciles the saved healthy schedules after cleanup, with busy/source/quit guards retained. No new runtime, effect provider, renderer operation or dependency was added.

## Verification and Review

Parent final focused **35/35**, related **84/84**, and independent **93/93** passed with zero skips/failures/cancellations and exit 0. TypeScript `--noEmit` exited 0. Counts overlap. Actual selected Main tests use only private first-party commands and fake providers; they prove cold choices are inert, active off waits for child retirement, caller loss cannot publish a choice, and failed sidecar publication preserves bytes while restoring a healthy peer's timer.

Parent and independent reviewer applied all three references: simplification, security/hardening and performance. All 11 frozen source/test hashes matched before and after independent verification. Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-related-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/user-raycast-install-selection.test.ts tests/user-raycast-installation-ipc.test.ts tests/user-raycast-ipc.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-alert-reset.test.ts tests/user-raycast-argument-ipc.test.ts tests/user-raycast-no-view-refresh-main.test.ts tests/user-raycast-no-view-refresh-main-boundaries.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-command-owner-main.test.ts tests/user-raycast-command-metadata-main.test.ts tests/user-raycast-preferences-command-owner.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-final-focused-20261019 --test --test-concurrency=2 --test-timeout=30000 --test-reporter=spec tests/user-raycast-refresh-settings.test.ts tests/user-raycast-refresh-settings-contract.test.ts tests/user-raycast-refresh-settings-ipc.test.ts tests/user-raycast-refresh-settings-main.test.ts tests/user-raycast-no-view-refresh-install.test.ts tests/user-raycast-no-view-refresh-records.test.ts tests/user-raycast-no-view-refresh-state-boundaries.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-final-types-20261019 ./node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-independent-final-20261019 --test --test-concurrency=4 --test-timeout=90000 --test-reporter=spec tests/user-raycast-refresh-settings-contract.test.ts tests/user-raycast-refresh-settings.test.ts tests/user-raycast-refresh-settings-main.test.ts tests/user-raycast-refresh-settings-ipc.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-ipc.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-command-owner-main.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/desktop-preload-command.test.ts
```

The companion JSON preserves 15 current-checkpoint receipts, terminal outcomes, arguments and source/test/log hashes, pinned Node 24.20.0 / SQLite 3.53.4, **265 recorded signal-0 checks returning ESRCH**, **120 absent journaled fixture roots**, and one separately identity-checked/removed performance root. These are recorded-identity checks, not a complete descendant journal. No prior checkpoint PIDs were rechecked. Runner root JSON does not itself contain an exit code.

## Confirmed Findings

Total confirmed pre-save defects: **2**, both fixed; **0** unresolved. Independent review raised the first; the second was caught by the parent during the initial implementation check. Independent final review found no further concrete issue.

1. **P2 — Failed settings changes could leave healthy refresh work stopped.** Impact: A failure after shared scheduler/Owner teardown could leave saved on choices with no active timer. Affected path: `src/main.ts`. Status: Fixed with guarded reconciliation in `finally`. Actual Main owner-loss RED/GREEN and held-retirement/corrupt-publication/healthy-peer checks pass and retain complete child cleanup.
2. **P2 — An early request-shape change rejected valid mutations.** Impact: Passing the full command mutation record to the strict two-field installation selection parser blocked valid choices and existing management actions. Affected path: `src/user-raycast-install-selection.ts`. Status: Fixed before checkpoint by validating the mutation separately and retaining the exact selection object. The initial six-pass/two-fail check was followed by 38 passing settings/legacy-reset/IPC checks and all final regressions.

The initial missing-feature REDs are not additional defects. Setup corrections included racing the mutation result when a retirement gate could never be entered, fixing a malformed boolean test value, and using a runtime-call cast for an intentional extra-argument preload check.

## Performance and Remaining Acceptance

A private eight-installation probe used 4 MiB of inert first-party bundle content per installation and one saved interval choice each. Three alternating samples compared the exact saved `4624a439` selection class with current source; the baseline copy changed only its five relative import paths, which the parent verified byte-for-byte. Both returned the same selected identity/global state and eight installation rows; current additionally returned one refresh row. No command was imported or executed.

Baseline/current median wall times were **38.29 / 40.83 ms**, with overlapping ranges **38.10–45.48 / 40.78–43.70 ms**. Median maximum event-loop gaps were **4.50 / 4.45 ms**. This characterizes the local added read cost; it is neither a speed improvement nor a maximum-roster/real Desktop guarantee. Fresh bundle validation remains; no cache was introduced. The copied baseline, probe, hashes, full samples and cleanup receipt are linked in the JSON.

Only finite child `tockteam-qwzg.8.14.11.3` is complete at this Host/bridge scope. Parent `.8.14.11` still requires rendered Settings controls, launcher on/off/error indicators and Enable/Disable/Refresh Now actions. All **37** requirement groups and **491** current source pins remain in the ledger, with complete/audit flags false.

No renderer was changed, so this checkpoint supplies no new visual result. No GUI/browser/native effect, product build/stage/install, third-party extension command or push ran. No supported extended-display capability is exposed and no actual display inventory was taken. The installed app is unchanged. A later approved build/install and Electron restart are needed to use this source; all native/visual/installed/real-command/human gates and the full goal remain open.
