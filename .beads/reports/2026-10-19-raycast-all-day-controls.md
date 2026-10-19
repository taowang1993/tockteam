# All Day Date Controls

DateTime fields and PickDate actions now offer **All Day**. The choice keeps the selected local calendar day, and switching it off chooses that day’s first valid local time. Ordinary days start at midnight; a day whose clock skips midnight starts at its first representable time. Date-only mode hides the redundant choice. Source commit: `df013745b93812f1ade79d83f5764930f138ba38`. Beads `tockteam-qwzg.8.3.6.5` remains **in progress** for guarded visual/native/installed/human acceptance. The installed app is unchanged.

The shared native checkbox keeps its own focused Return handling and native Space behavior. Form Tab order visits it, Up/Down follows the owning field, and Cmd/Ctrl+Return still submits. A choice made before entering a date stays local until a date is chosen; reset and declared mode changes reconcile it. Pending edits retain newer day/time intent across older echoes. Exact unchanged ISO instants, bounds and callbacks remain on the existing owned field/action path. A local `dateModeChanged` interaction becomes the existing fieldChanged wire; there is no new IPC shape, package, runtime or native authority.

PickDate changes remain drafts until **Apply Date** or **Clear Date**. Opening and **Cancel** are inert. A connected picker group, owning action, session, revision and existing guards bind Apply; retired controls cannot replay a callback. Existing native date/time inputs remain in use. This checkpoint does not implement natural expressions, presets or the complete feature-drawn calendar.

## Verification

Final parent focused checks: **56/56**. Related checks: **236 passed of 237**, with one explicit optional artifact source-hash skip because TRUSTED_RAYCAST_ARTIFACT_TAR was unset. Independent final checks: **56/56**. Final noEmit type check: exit0. Counts overlap.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-controls-final3-focused-20261019 --test --test-concurrency=4 --test-timeout=30000 --test-reporter=spec tests/user-raycast-date.test.ts tests/user-raycast-date-controls-renderer.test.ts tests/user-raycast-date-controls-runtime.test.ts tests/user-raycast-form-date.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-form-date-reset.test.ts tests/user-raycast-pick-date.test.ts tests/user-raycast-pick-date-renderer.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-controls-final4-types-20261019 node_modules/typescript/bin/tsc --noEmit
```

The JSON pins the exact expanded related command, source/test hashes, RED/GREEN and development receipts. The actual selected production Main owner, Manager and fresh first-party child run with a JSDOM view. A visible Form.Description shows the public SDK’s full-day Date result, then a specific-time Date after switching back. The public PickDate callback receives the selected day. Real native effects are denied and unused. This is source integration, not Electron or installed proof.

The production CSS source scan includes the shared field module and emits the checkbox/focus utilities. With the actual emitted flex rule, the redundant controls remain hidden in both surfaces. DOM cases cover empty choice, clear/reset, changing modes, exact bounds, pending echoes, keyboard/repeat/composition, canceled/detached controls, midnight clock jumps and year10000. Strict calendar validation now constructs UTC components numerically for canonical positive native years through six digits within Date range; signed expanded ISO instant serialization remains unchanged.

## Review

Total confirmed findings: **4**, all fixed. Remaining confirmed findings: **0**. Parent and independent review applied simplification, security/hardening and performance references.

1. **P2 — Keep Invalid Mode Changes Repairable.** Impact: A Date-only to DateTime mode change could throw while reading an invalid full-day draft. Affected path: `src/user-raycast-renderer.ts`. Fix/verification: Capture invalid drafts inside the conversion guard and retain a visible, repairable mode error. fixed; mode-keys RED/GREEN and final suites.
2. **P2 — Navigate From the Date Choice.** Impact: Up/Down from the new secondary All Day checkbox did not navigate the owning Form fields. Affected path: `src/user-raycast-renderer.ts`. Fix/verification: Treat only the owning date checkbox as its primary field for arrow navigation; keep normal Tab order. fixed; mode-keys RED/GREEN and final suites.
3. **P2 — Resolve a Skipped Midnight.** Impact: Unchecking All Day synthesized a nonexistent midnight on a valid local day with a midnight clock jump. Affected path: `src/user-raycast-renderer.ts`. Fix/verification: Shared conversion chooses the first representable local time through the existing calendar resolver; explicitly typed nonexistent times still fail. fixed; Sao Paulo Form/PickDate RED/GREEN and final suites.
4. **P2 — Retain Expanded Native Calendar Years.** Impact: The previous four-digit calendar-day format rejected All Day choices in native calendar years beyond 9999, while timed controls already supported them. Affected path: `src/user-raycast-date.ts`. Fix/verification: Strict numeric UTC calendar construction admits canonical positive native years through six digits within Date range, without calendar normalization; ISO instants retain signed expanded years. fixed; pure/Form/PickDate year10000 RED/GREEN and final suites.

The helper’s16 intermediate failures were harness corrections, not production findings. The parent also removed an unasserted local/UTC wait and fixed test type diagnostics. An independent receipt originally called final still pinned earlier test hashes; the parent treated it as historical and obtained the current56-test post-calendar run. The CSS receipt named red already passed its corrected DOM check; there is no confirmed CSS display defect. Details remain in the JSON.

## Cleanup and Remaining Gates

All **738 recorded process identities** passed **1476** positive/negative zero-signal ESRCH checks. All **274 journaled fixture roots** were absent with matching removal records; JSON fixture identities retain dev/ino where logged. Missing per-root journals in older existing related helpers and a complete descendant launch journal are not invented. No current fixture process remains.

No product build/stage/install, third-party extension execution, browser/Electron launch, native/account/clipboard effect or push occurred. Current tool metadata exposes no supported extended-display launch control; this is not a fresh display inventory. **No screenshot is available.** Guarded1512×949 at2× visual proof, actual native calendar behavior, assistive technology, signed/installed behavior and human acceptance remain open. A later approved build/install and Electron restart are required before these source changes appear in the installed app.

The ledger retains all **37 requirement groups**, goal/audit complete=false and **466 matching current pins** (459 unchanged, five updated, two added). Natural expressions/presets, the complete calendar and all other outstanding compatibility/release requirements remain in scope. The UI feature, date parent and full goal remain in progress.
