# Calendar-Day Date Data

Explicit day-only selections now retain their calendar meaning through DateTime callbacks, controlled fields, focus/blur, SubmitForm, PickDate, saved values and cold reopening. Source commit: `fec72710461d59cc9164f63a74485b1558af27fc`. This is the data foundation for the date picker; visible All Day controls, phrases, presets and the complete calendar remain unfinished. The installed app is unchanged.

The private date scalar accepts strict `YYYY-MM-DD` calendar days alongside existing canonical ISO instants. Day-only values decode locally into fresh real Date objects. Unchanged owned Date echoes retain their day string; callback mutations cannot rewrite the stored scalar. ISO midnight remains a timed instant in DateTime mode. Legacy ISO values, mode classification, exact timestamps, bounds/defaults and the bounded Cache tuple format remain compatible. No new runtime, IPC shape, package or native authority was added.

## Verification

Final parent focused checks: **44/44**. Independent checks: **44/44**. Related checks: **202 passed of 203**, with one explicit optional source-hash skip because TRUSTED_RAYCAST_ARTIFACT_TAR was unset. Type check: exit 0. Counts overlap. Exact commands, source hashes, logs, manifests and observed exit codes are pinned in the JSON.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-day-focused3-20261019 --test --test-concurrency=4 --test-timeout=30000 --test-reporter=spec tests/user-raycast-date.test.ts tests/user-raycast-form-date.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-form-date-reset.test.ts tests/user-raycast-pick-date.test.ts tests/user-raycast-pick-date-renderer.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-day-types2-20261019 node_modules/typescript/bin/tsc --noEmit
```

The actual first-party child/Manager fixtures demonstrate callbacks, asynchronous controlled echoes, mutation isolation, bounds, saves and reopening. Pure checks cover positive/negative offsets, two-digit years, DST, skipped midnight, an entire skipped day and malformed calendar normalization. Existing tests retain exact ISO subseconds/DST folds, stale owner/revision checks, resets and typed-action lifetime. Public RED initially rejected a valid calendar-day field; an independent action RED rejected the typed day selection. Fixture timezone/UTC-constructor mistakes and early type diagnostics were corrected and are recorded as setup/development failures, not extra product findings.

## Review

Total confirmed findings: **1**, fixed. Remaining confirmed findings: **0**. Parent and independent review applied simplification, security/hardening and performance references.

1. **P2 — Handle an Unrepresentable Local Day.** Impact: after a timezone change, a stored day skipped by that zone showed an unsupported-year message and focus could forward a value that cannot produce a Date callback. Affected path: `src/user-raycast-renderer.ts`. Fixed: show the actual calendar error and suppress that unrepresentable focus/blur event while allowing repair/reset and preserving valid canonical draft callbacks. Public DOM RED/GREEN and the final focused, related and independent checks pass.

## Cleanup and Remaining Gates

All **364 recorded process identities** passed **728** positive/negative zero-signal ESRCH checks. All **75 journaled fixture roots** were absent, each with a matching removal record. Earlier drafts lack per-root journals; no missing per-root observation or complete descendant launch journal is invented. All test processes are terminal.

There was no product build/stage/install, third-party extension execution, browser/Electron launch, native/account/clipboard effect or push. The current tool inventory exposes no supported extended-display launch control; this is not a fresh display inventory. There is no screenshot or current native/installed proof for this checkpoint. A later approved build/install and Electron restart are required before source changes appear in the installed app.

The ledger retains all **37 requirement groups**, goal/audit complete=false and **464 matching current pins** (455 unchanged, five updated, four added). The finite data-path child may close; parent `tockteam-qwzg.8.3.6`, date expressions/presets/All Day UI and the full compatibility goal remain open.
