# Owned Command Shortcut Registrations

This finite source owner implements `tockteam-qwzg.10.4.2` after the storage checkpoint `59ff708c28ecc2f6544cacd749f72a726dee1ede`. It provides registration, callback retirement and dispatch cancellation over an injected Desktop API. It is not yet connected to Main, command admission, the editor or a recorder. The full 37-group, 131-clause goal, approved extra controls and existing three exclusions remain active.

## Behavior

- The owner validates and snapshots the existing bounded shortcut model. It acquires only configured, currently available bindings. Unavailable or inactive choices remain in its inert state projection; it never writes persistence or prunes discovery results.
- A combination already registered by another part of the app stays untouched. OS registration refusal yields **Unavailable**. Only a confirmed successful registration permits this owner's callback or later unregistration. No `unregisterAll`, native/global input hooks or new platform permissions were added.
- Removal, replacement, pause and close revoke old callbacks before cleanup. Reordering unchanged bindings preserves their callback. Replacement on the same combination creates a fresh callback; an old captured callback cannot acquire the new command.
- One admitted dispatch runs at a time; repeated callbacks are coalesced without a queue. A microtask rechecks currentness before entering the caller's command owner. Retiring a binding aborts its signal, and replacement waits for the prior admitted promise to settle before another dispatch. The caller still must authenticate the exact current installation, approval, enablement, digest, command and arguments.
- Pause removes only this owner's keys and retains choices; resume retries them with fresh callbacks. A failed unregister leaves the callback inert, throws a cleanup failure and retains the exact key for retry. **Paused** describes local callback suppression; a thrown cleanup failure does not establish that the OS key was released. Root-shortcut coordination and recorder ownership remain future integration work.
- Close immediately revokes callbacks and aborts dispatch, waits for its admitted promise, and retains failed cleanup for a later close attempt. A late resume or synchronize cannot reopen a closed owner. Dispatch diagnostics cannot throw back into callback authority.

The pinned [Electron 42.3 global shortcut contract](https://raw.githubusercontent.com/electron/electron/v42.3.0/docs/api/global-shortcut.md) supports boolean registration refusal and limits `isRegistered` to this application's registrations. The owner therefore reports an unavailable combination without attributing it to another named app. No actual OS API was invoked in verification.

## Verification

The initial new public boundary was compiled and executed with a deliberately empty implementation. Its test failed because the configured choice was absent from registration state. This is a behavior RED for the new owner, not a missing module/import or a claim of an existing product regression. The untouched receipt is `2026-10-30-raycast-command-shortcut-registrations-red.tap`.

The first implementation passed that same test. The final normal lifecycle suite has seven checks; the independently authored failure suite has eight. Together they cover frozen choices, root/unowned key preservation, false/thrown registration, synchronous callback suppression, availability failures, invalid snapshot retirement, command replacement, deferred cancellation, repeated callbacks, pause/resume, failed cleanup retry and close waiting.

The broader final run passes **121 checks**, zero failures/skips, with this exact command:

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-shortcut-registrations.test.ts tests/launcher-command-shortcut-registration-failures.test.ts tests/launcher-command-shortcut-persistence.test.ts tests/launcher-command-shortcuts.test.ts tests/launcher-command-shortcut-store.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/launcher-extension-appearance-retirement.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-persistence.test.ts tests/launcher-settings-model.test.ts tests/launcher-settings-operations.test.ts tests/launcher-window-ipc.test.ts tests/launcher-command-alias-persistence.test.ts tests/launcher-command-alias-store.test.ts tests/launcher-command-aliases.test.ts tests/launcher-extension-appearance-store.test.ts tests/launcher-extension-appearance-settings.test.ts tests/user-raycast-command-alias-roundtrip.test.ts tests/user-raycast-extension-appearance-roundtrip.test.ts
```

All registration tests use private in-memory fakes. Existing persistence/selection checks use private filesystem fixtures. No Electron, browser, native addon, OS key, extension code, user profile, account, clipboard or Keychain operation ran. `node_modules/.bin/tsc --noEmit` exits zero.

Final confirmed findings: **0**. Parent and independent reviews applied all three references: simplification, security and hardening, and performance. The independent reviewer freshly passed the 15 checks with `.stage/node-runtime/bin/node --test --experimental-strip-types tests/launcher-command-shortcut-registrations.test.ts tests/launcher-command-shortcut-registration-failures.test.ts`; its typecheck and whitespace checks also passed. Its reviewed source/test hashes match the pins below. Independent console output was not saved as a raw receipt; parent receipts remain intact.

## Evidence Pins

| File | SHA-256 |
| --- | --- |
| `src/launcher-command-shortcut-registrations.ts` | `b80889d1a5082f1c0dd1049e27de62edc2c887f76a2d8cfe7a81fa71035670f5` |
| `tests/launcher-command-shortcut-registrations.test.ts` | `594e0fa7c8f7c8973660f4cf9f7d94a8bcb17c1b5642a2c0247a4d14d7ad8c62` |
| `tests/launcher-command-shortcut-registration-failures.test.ts` | `dd694a1f3d8adebe8995b4ca6a701cc8285733b3470bacadc24a292d78e954a9` |
| Initial behavior RED | `3b4ea27b95cf7ff4df70762b0b4a47c2de29693c943b5b18cba98f6eeb5baf33` |
| First one-check GREEN | `150c852f3dfa1325718998610620945e920d8a3248babd2941ecc23aaeb2d737` |
| Seven-check lifecycle receipt | `3ef19a2352831cb4ff6acadf97d2abb29e75459f07ca84c794b707ed6bcf8a87` |
| Final 121-check receipt | `77f6099df1f371873e1cdc66102e243bfd9102fc1d41cd63b5cea64086ec7567` |

Raw receipts remain byte-for-byte original; whitespace checks exclude only this report family's `.tap` files. Historical reports and the compatibility ledger remain unchanged.

## Unverified Gates

Production Main must connect current bindings and execution availability, fresh command admission, view/no-view/menu presentation, required inputs, updates, enablement, startup and shutdown. Recording additionally needs a single current editor owner and root-shortcut coordination. Source tests establish neither physical key delivery, actual conflicts/key release, non-US keyboard behavior nor Desktop/native/installed acceptance. No raw/main-screen/app fallback was used while the supplied extended-display tool is unavailable.
