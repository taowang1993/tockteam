# Custom Command Shortcuts and Launcher Controls

December 27, 2026 · Source `a7ea1f5d` · [Results](results.json) · [Reference](../../../.agents/references/tocklauncher.md#storage-ownership)

**Custom Command Shortcuts and the additional launcher controls meet their scoped criteria.** The decision covers `tockteam-qwzg.10.4` and its parent `tockteam-qwzg.10`. Tinycast compatibility, current installed packages and release have separate requirements.

## Findings

**Two confirmed findings, both resolved.** No product-code defect was confirmed.

1. **Medium · The restart test missed a saved setting.** The first [fixture](restart.mjs) checked only the enabled flag. An unexpected change to the stored accelerator could have escaped detection. Added the non-default value `Control+Shift+F9` to the profile and verified the setting and all exported backups in four processes. The [settings model](../../../src/launcher-settings-model.ts) treats it as status-only. The [Mac controller](../../../src/launcher-window-controller.ts) still selects Option+Space. Verified both at `801d7d40`.
2. **Low · The launcher reference described working controls as unfinished.** [Storage Ownership](../../../.agents/references/tocklauncher.md#storage-ownership) still said Main did not register shortcuts and some installed controls were awaiting their first checks. Readers could repeat completed tests. Updated the reference and checked the links against the implementation and dated evidence.

The primary and independent reviews applied code simplification, security and hardening, and performance optimization. The review checked that [Main](../../../src/main.ts) uses the dedicated registration owner, limits execution to one admitted dispatch at a time and revalidates the current target through the existing search and launch paths. Settings never grant execution rights. Both reviews found the scoped behavior correct after the test correction.

## Current Source Checks

All **702 tests in 112 files** passed, with no skips, failures or cancellations. The **208 shortcut tests in 35 files** also passed separately. These sets overlap. TypeScript passed. The [coverage verifier](../2026-12-27-launcher-coverage/verify.py) passed under Python 3.15 after the system Python lacked `Counter.total()`.

The [new restart fixture](restart.mjs) ran four independent Node processes at `801d7d40` with one temporary profile and two synthetic extensions. Both commands had the same name and title. The test used real settings, catalog, search, registration and retirement code. It supplied an in-memory keyboard adapter and stopped at launch preparation. It used no physical keys, OS registrations, extension execution or Keychain.

1. Saved two distinct bindings and rejected a write based on an outdated roster. Both registered despite the commands being hidden from ordinary search.
2. Reopened the profile. Two immediate activations produced one preparation for the requested installation. Staging a replacement preserved the old approved command. Disabling it retired the callback. Approving the replacement left it disabled.
3. Reopened with the other binding still active. After explicit enablement, the previous action still failed, the new digest worked and a missing command failed. Removing the first extension retired only its choices.
4. Reopened the surviving command. Callbacks retained across pause or shutdown could no longer prepare it. Its current callback worked once. Nicknames, icon choices, exclusions, favorite order, unrelated entries and the disabled launcher hotkey matched the expected settings and backups.

The test checked for missing required input, a valid sample password and absence of the password in every file after each phase. All four processes closed their repositories and released registrations. The disposable root was removed.

## Mac Evidence

- **H12 and H14.** The [December 24 keyboard run](../2026-12-24-launcher-keyboard/report.md#mac-global-shortcuts) showed **Unavailable** becoming **Active** after the competing process released Control–Shift–J. One Control–Shift–K press produced one silent success. Both sessions ended early with exit code 1 after the observed events. The earlier [conflict check](../2026-12-17-raycast-mac-shortcut-conflict/report.md) also verified recovery, a clean exit and availability of Option–Space.
- **H15.** In a separate successful run, the original menu handled one selection 19.29 seconds after a silent command succeeded in another session. All three combinations became available again.
- **H13 and H17.** In the [signed hands-on checks](../2026-12-26-launcher-verification/report.md), **Test Passphrase** opened empty and focused three times. Cancel and reload cleared the sample. One submission succeeded. On the failure path, one physical Esc returned focus to search in 113 ms.
- **H16.** [Notification history](../2026-12-26-launcher-verification/followup.json) recorded **Command Could Not Run** once. Screen sharing suppressed the popup. The owner [waived the visual check and skipped the remaining VoiceOver work](../2026-12-26-launcher-verification/decisions.json).

The 13 source paths containing `command-shortcut` matched across the five H12–H17 revisions and the reviewed source. Other files changed, including Main in earlier runs. No new physical, installed or popup check is claimed. The signed keyboard evidence and the simulated restart fixture answer different questions.

## Other Controls

The earlier signed Mac build `5ef65a4c` used two launches of a disposable application for each installed check. [Nicknames](../launcher-current-nicknames-installed/report.md) worked with both search engines. [Visibility and favorite order](../launcher-current-visibility-installed/report.md) survived restart and disablement. [Extension icons](../launcher-current-icon-installed/report.md) persisted and reset. [Build Storage](../launcher-current-build-storage-installed/report.md) preserved active work and kept the removed workspace absent. The [adjacent draft checks](../2026-10-31-raycast-adjacent-settings-drafts.md) used source and private fixtures. They verified that metadata edits preserve independent drafts and that a real change of installation state resets them.

## Reproduction

Use Node 24 and Python 3.10 or newer from the repository root. The test selections below use the reviewed revision. The offline verifier checks the recorded paths and historical evidence independently of a new test run.

```bash
node --test --test-concurrency=2 --test-reporter=tap $(git ls-files 'tests/*command-shortcut*.test.ts' | LC_ALL=C sort)
node --test --test-concurrency=2 --test-reporter=tap $(git ls-files 'tests/*.test.ts' | grep -E '(^tests/(launcher|user-raycast)-.*(command-(alias|settings|shortcut|visibility)|installed-command|extension-appearance|extension-icon|favorite-|settings-drafts|build-(storage|recovery|activity)|shortcut-pause|extension-settings))' | LC_ALL=C sort)
pnpm run typecheck
node .beads/reports/2026-12-27-launcher-controls/restart.mjs
python3 -IB .beads/reports/2026-12-27-launcher-coverage/verify.py
python3 -IB .beads/reports/2026-12-27-launcher-controls/verify.py
```
