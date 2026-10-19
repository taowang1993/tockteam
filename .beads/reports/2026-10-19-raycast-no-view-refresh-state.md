# No-View Refresh State — 2026-10-19

Source commit: `158e1e75a891c91ca78dd4da413f7fdd6a3d14b5`. This checkpoint adds inert Host operations for refresh choices and run history. Automatic execution, actual manual-run recording, Settings, launcher status and actions remain unwired. The full compatibility goal remains open.

## Saved Behavior

- Cold reads authenticate the approved current command, digest, mode and interval without creating files or importing extension code. Disabled extensions remain manageable.
- An explicit off choice can precede the first run, including commands with required inputs. Recording a later manual run preserves that choice. Enabled records require a private normalized input snapshot; original object mutations cannot change it.
- A separate Host-derived `state/<extension>.json.command-refresh.v1.json` sidecar preserves SDK storage, Cache and subtitle bytes. Valid private launch inputs can exceed the subtitle store's 4 KiB per-value bound, so they reuse the existing guarded command-state writer instead.
- The extracted writer retains the menu envelope, file path and error behavior, validates file/ancestor identity and bounded plain records, writes a private synchronized temporary file, and rechecks identity before atomic publication. Each sidecar is bounded to 1 MiB and 256 records. Meaningful updates retain only current/previous digest records.
- Manual and scheduled starts rotate a private revision. Completion consumes that revision once, so a later setting or same-millisecond manual run prevents an older outcome from overwriting its history. Failure text is generic; failure counts cap at 16. Update/recovery preserves each digest's choice, and uninstall removes the derived state.

The nonce is Host state, not renderer execution authority. These operations execute no command. Runtime admission, priority, deadlines, cancellation and the existing single scheduler still need to call them.

## Verification

Public behavioral RED checks first showed missing manual opt-in, explicit opt-out and run-history admission. After implementation:

- Parent focused: **26/26**, exit 0; related installation/preferences/arguments/confirmation/menu refresh/policy checks: **60/60**, exit 0.
- Independent review: **29/29**, exit 0. All six reviewed source/test hashes matched before and after the run and match the committed checkpoint. Counts overlap.
- TypeScript `--noEmit`: exit 0. Exact-path source and staged whitespace checks passed.

Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-green-history2-20261019 --test --test-concurrency=2 --test-timeout=30000 --test-reporter=spec tests/user-raycast-no-view-refresh-install.test.ts tests/user-raycast-no-view-refresh-state-boundaries.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-command-metadata-install.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-foundation-related-20261019 --test --test-concurrency=4 --test-timeout=60000 --test-reporter=spec tests/user-raycast-install.test.ts tests/user-raycast-argument-install.test.ts tests/user-raycast-preferences-install.test.ts tests/user-raycast-alert-choices-install.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-refresh-policy.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-independent-20261019 --test --test-concurrency=4 --test-timeout=90000 --test-reporter=spec tests/user-raycast-no-view-refresh-install.test.ts tests/user-raycast-no-view-refresh-state-boundaries.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-refresh-state.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-draft2-types-20261019 node_modules/typescript/bin/tsc --noEmit
```

The companion JSON stores 15 current-turn receipts with test manifests, observed terminal exit status, log hashes, pinned Node 24.20.0 binary and six final file hashes. The runner's `-root.json` holds process IDs and paths, not an exit code. Final cleanup checked 45 recorded wrapper/root/group identities with signal 0, all `ESRCH`, and 58 journaled fixture roots were absent. No complete descendant journal is claimed. Initial helper unavailable-command/uninstall expectations and the parent rejection-message expectation were corrected; these were fixture errors, not confirmed product defects.

## Review and Remaining Acceptance

**Total confirmed findings: 0.** Parent and independent reviewer applied all three review references: simplification, security/hardening and performance. The shared writer extraction avoids a second persistence mechanism and introduces no dependency. This is bounded state verification, not a responsiveness benchmark or an account-level sandbox claim.

The no-view refresh feature `tockteam-qwzg.8.14.11` remains in progress. The next child `.8.14.11.2` covers the shared timer, existing Owner/Manager runtime and complete retirement; visible controls and final acceptance remain required. No GUI, native effect, product build/stage/install, third-party command execution or push ran. No supported extended-display tool is exposed in this thread; no actual display inventory or screenshot was taken. The installed app is unchanged.

The ledger retains all 37 requirement groups, 479 current source pins, `complete: false` and `requirementAuditComplete: false`. Source progress does not close the guarded visual/native/installed/real-command/human gates. Tinycast's pinned documentation was used only as a behavior reference.
