# Command Shortcut Storage

This finite source slice implements `tockteam-qwzg.10.4.1` after base `ad324f91c941597fc0250748087b2326ecc9d707`. It preserves command shortcut choices through settings backup, restore and explicit extension removal. Global registration, conflict feedback, recording, command execution and actual Desktop acceptance remain open under `.10.4`.

The original 37 groups, 131 clauses and three exclusions remain mandatory alongside the user-approved extra controls. No product build, app, browser, native addon, OS shortcut, user profile, account, Keychain or clipboard operation ran in this slice.

## Behavior and Ownership

- `searchEngine.commandShortcuts` is a seventh internal setting, producing 107 runtime keys alongside the unchanged 100-row generated catalog. Generic renderer setting writes reject it. Typed settings snapshots and file backups retain it without provider rescans.
- At most 512 rows bind a stable installation ID and command name to a canonical macOS accelerator. These selectors carry no digest, approval, enablement, launch inputs or execution authority. Unavailable installations' choices remain stored; no discovery pass prunes them.
- The pure model copies exact own-data records into frozen snapshots, rejects duplicate selectors or combinations, and reserves Option+Space for the launcher. Case-insensitive aliases and US shifted punctuation normalize to one representation. Standard primary modifiers work with function keys; bare or Shift-only F1–F24 are also accepted. Ordinary keys require Command, Control or Option. Media, lock, Globe, Fn and modifier-only hooks are outside this finite model.
- The dedicated store snapshots the complete caller base and requested roster before queuing. It rejects stale bases, cancelled operations and retired owners. Loss of ownership after persistence reports an uncertain outcome while preserving the durable choice for explicit reload.
- Explicit removal retires the selected installation's shortcut rows with its existing nickname, favorite, exclusion and appearance references. Recovery restores only fields that still equal this removal's own snapshot; newer edits remain intact. The existing selection/digest admission, command shutdown and fixed recovery diagnostics remain in place. This is coordinated recovery across settings and removal, not crash-atomic storage across files.

The accelerator vocabulary and macOS modifier aliases were checked against the pinned [Electron 42.3 shortcut documentation](https://raw.githubusercontent.com/electron/electron/v42.3.0/docs/tutorial/keyboard-shortcuts.md) and [key conversion source](https://raw.githubusercontent.com/electron/electron/v42.3.0/shell/common/keyboard_util.cc). This source validation does not prove OS registration, physical keyboard layouts or actual shortcut delivery.

## Verification

The genuine public RED used the existing `LauncherPersistenceRepository.updateSettings()` before the new key was wired. The selected test ran and failed with `Invalid TockLauncher setting update`; its untouched original console receipt is `2026-10-30-raycast-command-shortcuts-persistence-red.tap`. The new pure model's missing import was not counted as RED.

The same persistence test now passes through update, export, reset, import and cold reopen, retaining favorites and the launcher's disabled state. Additional checks reject malformed imports atomically and restore an older backup without inventing shortcut choices. The real private catalog/selection removal test removes only the chosen installation's bindings and never imports the fixture's extension code.

Focused command, 42 passes, zero failures/skips:

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-shortcut-persistence.test.ts tests/launcher-command-shortcuts.test.ts tests/launcher-command-shortcut-store.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/launcher-extension-appearance-retirement.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts
```

The broader command adds these explicit existing selectors and passes 106 checks, zero failures/skips:

```text
tests/launcher-persistence.test.ts
tests/launcher-settings-model.test.ts
tests/launcher-settings-operations.test.ts
tests/launcher-window-ipc.test.ts
tests/launcher-command-alias-persistence.test.ts
tests/launcher-command-alias-store.test.ts
tests/launcher-command-aliases.test.ts
tests/launcher-extension-appearance-store.test.ts
tests/launcher-extension-appearance-settings.test.ts
tests/user-raycast-command-alias-roundtrip.test.ts
tests/user-raycast-extension-appearance-roundtrip.test.ts
```

Both commands use only the staged Node runner and private filesystem/fake boundaries. `node_modules/.bin/tsc --noEmit` exits zero. Source/document whitespace validation excludes only this report family's raw test receipts so their original bytes remain intact.

Final confirmed findings: **0**. Parent and independent reviews applied all three references: simplification, security and hardening, and performance. The independent reviewer freshly passed 38 checks using the focused command above without `tests/launcher-extension-appearance-retirement.test.ts`; its command additionally passed `--experimental-strip-types` and used the default reporter. Its typecheck and source whitespace checks also passed. The independent run has no saved raw receipt; the two parent receipts are retained verbatim.

## Evidence Pins

| File | SHA-256 |
| --- | --- |
| `src/launcher-command-shortcuts.ts` | `470c17404408d95bd9b881d92a1e182d4c9f14965026240a769ca66f8bcac02f` |
| `src/launcher-command-shortcut-store.ts` | `2ed3148f75180634a88b218fc5e3bd80d6c326f7f3d0c4b53e629640c315289c` |
| `src/launcher-command-settings-retirement.ts` | `d2ec07cd3627afe0c37a8a358c5b1644fe740fad8307a9af035579b9fae38f20` |
| `tests/launcher-command-shortcut-persistence.test.ts` | `da6374b3cb4bcbae54f6b63d911cef36c619123198948a32209d4d5cbb4d09df` |
| `tests/launcher-command-shortcut-store.test.ts` | `27aed7015b8c3bde6cdea132137d5a4d5ed532974d9c290ced0185ebe4b98943` |
| `tests/launcher-command-shortcuts.test.ts` | `3b5fa7a4e44816bc7e2bbed2cdce18ce8e49155388d190cccf42e4190e33b0bc` |
| Original public RED receipt | `b7705b6756046c96bf9679c7d9b34d8a5b0fac23f08c0f504bf2620645feb0cf` |
| Focused 42-check receipt | `81e6eed0eeaaaeaf7c3f4460f0ad9ff4376a37f941c22bd555f23c14c23c5853` |
| Broader 106-check receipt | `6c372d2bc1167fd350c8a6204be2221ea4613186fc01ac40134588c16e4b8ec3` |

## Unverified Gates

There is no command shortcut editor or registration/dispatch integration in this slice. OS conflict detection, invocation arguments, recorder ownership, runtime update/disable/cancellation, physical keys and teardown require subsequent work. The supplied extended-display launcher is unavailable; no raw Electron, main-screen, Apple Events or native fallback was used. Existing native, packaging, installed, provider, fidelity and human acceptance gates remain open. The historical compatibility ledger and failed receipts were not refreshed or replaced.
