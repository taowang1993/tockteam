# Owned Shortcut Targets and Inputs

This finite source slice implements `tockteam-qwzg.10.4.3` after `ab2e5592b90aa0932998b81df2817e8030688fa9`. A Host can prepare one fresh shortcut target through existing command rows and input admission, and supersede an earlier root search before publishing its frame. Production global-key/Main/renderer intent integration remains open. The full 37 groups, 131 clauses, three exclusions and approved extra controls remain active.

## Behavior

- `shortcutRow()` validates a canonical saved-choice-shaped selector, checks caller currentness before catalog access and after optional asynchronous artwork, and reads the current owned enabled/launchable command. It returns the ordinary action/digest/input row without changing management selection or either provider scan sequence. The caller must still prove the actual saved binding and window current at publication and launch.
- View, no-view and menu targets keep existing metadata and admission rules. Menu input metadata retains **Start Menu and Save Inputs** and its existing saved-input warning. A staged update does not replace an approved digest; a newly approved update gives a fresh row, while an old action fails re-admission.
- Explicit shortcut preparation is independent of ordinary hidden search rows. It does not enable or approve an extension, import command code, persist inputs, publish an action by itself or make an unavailable target executable.
- The existing callable search-IPC disposer now has a frozen Host-only `supersedeSearch(owner)` method. It removes only that owner's pending token, preventing an earlier awaiting search from replacing the shortcut frame. Later normal searches remain usable. No IPC channel or preload method exposes this operation.
- Disposing the registration clears pending tokens and rejects every retained handler before its guard, settings, action or publication effects. The underlying generic handler-removal behavior is unchanged; an injected removal failure still propagates, while this closed owner refuses its retained callbacks.

## Confirmed Findings

One confirmed CPU callback-level finding was fixed; final parent and independent reviews have **zero remaining findings**.

1. **[P2] Reject retained callbacks after disposal.** A retained search handler could publish a new action frame after its registration had been disposed. `src/launcher-ipc.ts` now checks the closed owner for every handler and after asynchronous search work. The selected public regression ran and failed with a missing rejection, then passed after the fix. The lifecycle tests also confirm that retained command-info, invoke, cancel and settings handlers cannot touch their dependencies after disposal. No live Electron reproduction or native cleanup success is claimed.

## Verification

Three behavior REDs are retained verbatim: pending search replacing an explicitly published frame; a retained callback running after disposal; and the new target boundary failing to provide a current command row. The new target test executed a compilable boundary with an unavailable implementation; no missing-module error was counted as RED. The corresponding first GREEN receipts are also preserved.

The private first-party chain prepares an approved synthetic command, hides it from ordinary search, publishes an opaque action, reads its metadata through restricted preload/IPC, fills the existing JSDOM input form and re-admits the arguments with `prepareCommandLaunch()`. Required text and dropdown validation reject invalid inputs, passwords clear after success, management remains on a different installation, and no extension code is imported. This chain stops at launch preparation; it does not start a child.

The independent target tests cover all three modes, disabled/unapproved/missing/removed or trust-tampered targets, staged/current digest separation, stale action refusal, pre-catalog currentness and retirement during artwork work alongside an ordinary scan. Artwork uses owned private PNG fixtures and a fake image service, not a native renderer or pixel-fidelity proof.

The initial typecheck caught two test-fixture typing errors: an internal action row was spread into a public result, and result string literals widened. The test now uses the real action store for publication and a typed provider result. This fixture repair changed no production behavior. The original tool failure remains part of the session; it was not classified as a product finding or a new behavior RED.

Final parent command: **102 passes**, zero failures/skips:

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-ipc-owned-frame.test.ts tests/launcher-ipc-owned-frame-lifecycle.test.ts tests/user-raycast-command-shortcut-inputs.test.ts tests/user-raycast-command-shortcut-targets.test.ts tests/launcher-ipc.test.ts tests/launcher-actions.test.ts tests/launcher-preload-bridge.test.ts tests/launcher-command-input.test.ts tests/launcher-command-inputs.test.ts tests/user-raycast-root-input-contract.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-root-search-main.test.ts tests/user-raycast-launcher-artwork.test.ts tests/launcher-result-images.test.ts tests/launcher-result-images-preload.test.ts tests/launcher-result-images-renderer.test.ts tests/launcher-result-images-contract.test.ts tests/launcher-command-shortcuts.test.ts tests/launcher-command-shortcut-registrations.test.ts tests/launcher-command-shortcut-registration-failures.test.ts
```

`node_modules/.bin/tsc --noEmit` exits zero. Parent and independent reviews applied simplification, security and hardening, and performance references. The independent reviewer freshly passed all 12 new checks using staged Node with `--test --experimental-strip-types` and the four new files first listed above; its typecheck and whitespace checks also passed. Its console receipt was not saved. Parent raw receipts remain untouched; whitespace validation excludes only this report family's `.tap` files.

## Evidence Pins

| File | SHA-256 |
| --- | --- |
| `src/launcher-ipc.ts` | `b76dd8642d31765737f60e92c0da42c0f16fed74caa9bea07a468c21c2f62c09` |
| `src/user-raycast-launcher-search.ts` | `38ee1331285dea233b1df255c73fd2eb2c18af621504d5ad07e053dbb1af88f4` |
| `tests/launcher-ipc-owned-frame.test.ts` | `b355ec5807c16ecbc3bf0949afece40efc0a9843b3feeec7c6de429462abcae9` |
| `tests/launcher-ipc-owned-frame-lifecycle.test.ts` | `135b8ca56b67a7f688486b2e44b793a654df23653b2346c7e9b60f016557b080` |
| `tests/user-raycast-command-shortcut-inputs.test.ts` | `94f0d3040d474e289e8015596d54b5918e7386b19c3920a683c537e1fa2bc97d` |
| `tests/user-raycast-command-shortcut-targets.test.ts` | `e382d68408e069f65ffd4b70e6d65be599f93be92fa9b2e12d35e172c6a6c7ba` |
| Pending-frame RED | `72f97442e9043ea81ad351ec768c936a373cb9527217b4391e2f073f4bf51f01` |
| Pending-frame first GREEN | `3914b26b6ecbe8451863d8fe04de8ecb15584aeba2d278f8c21520e01b94fdf4` |
| Disposal RED | `7d4d05bb2c470ec5c4ffb84d617ceecf6509eca14da44acdcbe0572af3c4d227` |
| Disposal first GREEN | `9abfe005538fbdf2201514e470195403bceeac296b5f1db8f2736bf6b098ecbb` |
| Target RED | `1df90ec74977cb41c1d5a4f6f04b06495fc4531553447f0a47c16b53209fb262` |
| Target first GREEN | `b199c13f85aa9cf3d11c5478ecef1e87bea750cac81e62f924b0fd83c9877b23` |
| Earlier eight-check chain | `97799036b6a22881773ed25f0765192ec1283833f3bbd93f86a1301ca5183ab2` |
| Final 102-check receipt | `aa464c2223f820fcbc4c6bfe9f28f69f4ab1a0ccce523a8d29ee388ef6e31420` |

## Unverified Gates

Main still needs to bind an actual configured global key to an owned window and current binding intent, publish a frame, coordinate input/automatic activation and preserve view/no-view/menu presentation. Final pending-intent cancellation, action expiry/retry, root query and SDK-view transitions, recorder/root shortcut ownership and runtime teardown remain integration work. No product build, actual app/browser/native/OS-key run, third-party command, user data, account, clipboard or Keychain operation occurred. The supplied extended-display tool is unavailable; no raw/main-screen/native fallback was used. Historical native failures and the compatibility ledger remain intact, and Desktop/packaging/installed/provider/fidelity/human acceptance remains open.
