# Background Refresh Settings Source Checkpoint

Saved on 2026-10-19 at `4d85c89d9eb1dc8f2fe193211f3c474464601cf1`, with the configured-choice foundation at `fd2116b59d6738b657f442f6631b3dca7b266568`, over `443aa852`. This is progress on `tockteam-qwzg.8.14.11.4`; the issue and full compatibility goal remain open.

The existing extension management view now has **Background Refresh** controls for each eligible no-view command. The choices distinguish **Off Until the First Run** from saved **On** and **Off**. An explicit Off can be saved before a required-input command has ever run. Turning On requires an enabled installation and any required saved inputs. Settings shows **Interval**, **Last Refresh**, and a bounded generic last error; **Reload Details** reads current history without starting a command. This is an explicit read, not automatic polling.

The new `configured` boolean reveals whether a choice exists. It adds no private arguments, launch context, fallback text, nonce, or file path to the renderer. The private sidecar format is unchanged. The strict status validator rejects unconfigured rows with enabled state or history. Existing Host mutation authority remains the exact installation ID, digest, and command.

The UI uses the established imperative DOM, native select, and semantic Tailwind tokens. It adds no framework or dependency. Pending changes are single-flight; stale/disposed controls and late replies cannot act on a replacement command. Text drafts survive saves, reloads, and failures. If a write reply and reconciliation both fail, or a reload fails, unconfirmed controls are retired and Reload Details remains available. A successful read restores current choices. Production CSS scans the new module.

**Verified scope:** bounded DOM rendering, emitted CSS, current Host/IPC contract, related first-party fixtures, and type checking. The command and feedback presentations do not mount management controls. Discovery/status reads remain inert.

**Not verified:** actual browser geometry/layout, native select popup behavior, screenshots, accessibility technology, Electron/package loading, installed behavior, real third-party commands, or human visual acceptance. Current tool metadata exposes no supported extended-display guard/owned CDP capability. That is capability absence, not a fresh inventory of physical displays. No browser launch, headless/raw fallback, external runner, user-app attachment, or screenshot publication was attempted. The installed app is unchanged; after the permitted build/install step, start or restart Electron to see this UX change.

## Fresh Verification

Final parent checks passed **37/37 focused**, **102/102 related**, and `tsc --noEmit` exit 0. Independent review passed **37/37** against the final v3 frozen ten-file manifest; all ten hashes matched before and after. All three required review references were applied: simplification, security and hardening, and performance. Earlier independent 37/37 and 102/102 runs used v2 and are historical. Counts overlap across runs and are not added.

Exact final parent commands, executed in `/Users/taowang/projects/tockteam`:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-ui-final-v3-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/user-raycast-refresh-settings-contract.test.ts tests/user-raycast-refresh-settings.test.ts tests/user-raycast-refresh-settings-main.test.ts tests/user-raycast-refresh-settings-ipc.test.ts tests/user-raycast-refresh-settings-renderer.test.ts tests/user-raycast-refresh-settings-lifecycle.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-ui-related-v3-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/user-raycast-renderer.test.ts tests/user-raycast-installation-renderer.test.ts tests/user-raycast-preferences-renderer.test.ts tests/user-raycast-command-owner-renderer.test.ts tests/user-raycast-action-panel-build.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-preferences-editor-ipc.test.ts tests/user-raycast-installation-ipc.test.ts tests/launcher-renderer-build.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-settings-ui-final-v3-types-20261019 node_modules/typescript/bin/tsc --noEmit --pretty false
```

The wrapper uses the pinned Node `24.20.0` with `NODE_DISABLE_COMPILE_CACHE=1`, captures a detached owned process group and log, and records test-file hashes. Its root JSON has no exit code; exit codes in the companion proof come from actual parent/helper/reviewer terminal results. Node SHA-256 remains `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`; SQLite is `3.53.4`.

The first public UI check ran before implementation: **7 selected, 2 passed, 5 failed** because the controls and metadata error were absent. Initial GREEN passed 7/7. Separate public RED/GREEN checks cover configured-state validation, missing Reload Details, source/removal consent, focus after reorder, actual production CSS scanning, and uncertain-state recovery. The final six-file focused selection includes 21 UI/lifecycle/CSS cases and the existing Host/contract/IPC cases.

Final logs:

```text
/tmp/raycast-refresh-settings-ui-final-v3-20261019.log
/tmp/raycast-refresh-settings-ui-related-v3-20261019.log
/tmp/raycast-refresh-settings-ui-final-v3-types-20261019.log
/tmp/raycast-refresh-settings-independent-v3-focused-20261019.log
```

Their exact manifests, root receipts, log hashes, counts, and earlier development attempts are retained in the companion JSON. The accepted final source manifest is `/tmp/tockteam-raycast-refresh-settings-ui-frozen-v3-20261019.json`. Earlier manifests are historical.

## Confirmed Findings

**Total confirmed pre-save findings: 4. All four are fixed; zero unresolved confirmed findings.** These were found during implementation and review of this checkpoint, not newly discovered shipped defects.

1. **P2 — stale review/removal consent.** A changed source or selected installation could retain reviewed-source checkboxes or Confirm Remove. Affected path: `src/user-raycast-renderer.ts`. Fixed by clearing review/removal state in canonical installation retirement and when same-install reload changes source digests. Three valid public-DOM scenarios reproduced the problem before the fix and pass afterward. Reported by independent review.
2. **P2 — uncertain choices remained actionable.** A failed save plus failed reconciliation, or a failed reload, left old choices available. Affected paths: `src/user-raycast-renderer.ts`, `src/launcher-user-raycast-refresh-settings.ts`. Fixed by withholding unconfirmed rows, preserving drafts, focusing the recovery control when needed, and restoring choices only after a successful read. Two public scenarios failed before the fix and pass afterward; reinserted retired controls stay inert. Reported by the parent acceptance audit.
3. **P2 — keyboard focus lost after row reorder.** Moving a current row could leave focus on the document body. Affected path: `src/launcher-user-raycast-refresh-settings.ts`. Fixed by retaining controls and restoring the still-current connected control if a reorder loses focus. The corrected lifecycle fixture reproduced this failure and passes afterward. Reported by Luna lifecycle verification.
4. **P3 — missing production CSS scan input.** The new module was absent from the launcher source list, omitting its fixed select height, section spacing, and reload alignment rules. Affected path: `scripts/build.mjs`. Fixed by registering the module; a bounded check compiles CSS from the actual production input list and verifies emitted utilities. It failed before the fix and passes afterward. Reported by independent review. No product build ran.

Development fixture corrections are recorded separately in JSON and are not additional product findings. The early configured-state negative case and busy-control expectation were corrected; the accepted consent RED uses valid public DTOs and currently mounted checkboxes.

## Custody and Remaining Work

The one-time finalizer inspected **30 current-turn receipts**, obtained **120 ESRCH results** for recorded wrappers/root groups/child groups, and confirmed **48 journaled temporary fixture roots absent** with matching removal diagnostics. It reparsed the raw logs rather than relying only on the helper extraction. It did not recheck earlier checkpoint PIDs. No GUI process was started. A complete descendant PID journal was not captured; this is bounded recorded-process/group evidence, not a claim about unjournaled descendants.

No full root test, product build/stage/install, installed smoke, native effect, third-party execution, Keychain/OS-input/account operation, or push occurred. The production stylesheet check compiled in memory from the existing Tailwind builder. Existing first-party Main fixtures use inert runtime scaffolding and newly authored commands; they grant no actual native/third-party acceptance.

All **494 current source pins** and the pinned Tinycast reference hash match the checkpoint. All **37 requirement IDs** remain unique. The ledger keeps the goal active and `complete: false`, `requirementAuditComplete: false`.

The Settings visual gate remains open. Ordinary launcher status/error indicators, command actions, and Refresh Now are still required; this checkpoint does not implement them. Maximum active-roster responsiveness, full native menu behavior, installed/signed packaging, real-command coverage, and the complete 37-group audit and human acceptance also remain open. The original in-process public-AppKit bridge and the single DSH composition/runtime boundary remain unchanged.

Companion proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-19-raycast-refresh-settings-ui.json
```
