# Mac Shortcut Conflict and Recording

TockLauncher now keeps **Control–Shift–J** saved as **Unavailable** when another process owns the shortcut. Once the other process releases it, **Reload Shortcuts** switches the saved binding to **Active**. The user can continue without another recording or save.

**The physical keyboard check passed on December 17, 2026.** A fresh, locally signed build of `308f72b8` ran on the extended Sidecar display. The [physical results](physical.json) include build identifiers, event times, shortcut delivery, focus and cleanup. The earlier [automated results](result.json) cover the isolated editor at `f498a0e3`.

## Physical Keyboard Check

The operator used a Mac keyboard. The test driver opened the editor, saved the recorded shortcut, selected **Reload Shortcuts** after the other process released the key, and quit the temporary app. It generated no keystrokes. The other process registered only Control–Shift–J and counted its own shortcut activations.

1. **Record Shortcut** captured Control–Shift–J for **Check Shortcut View**. The editor showed **Not Set** until the driver selected **Save Shortcut**.
2. The operator and the editor both reported **Unavailable**. One activation reached the other process while it held the exclusive registration. TockLauncher opened no dialog.
3. After release and reload, the saved shortcut showed **Active**. The next press opened **Check Shortcut View** exactly once. The empty **Test Passphrase** field had focus and fit fully inside the dialog. No passphrase was submitted.

The build took 9 minutes and 19 seconds from source preparation to a ready editor. The launcher measured 750 × 475 CSS pixels at 2×. The temporary app exited with code 0 and no launcher errors. All supervised processes stopped. The build, test copy and profile were removed. Control–Shift–J and Option–Space were available again, and the default link handlers were unchanged.

## Findings

Two confirmed findings were fixed.

1. **High · A shortcut could appear active while another app owned it.** On this Mac, Electron accepted a shared registration for Control–Shift–J while an independent helper held the combination exclusively. The status could therefore promise a command that would never receive that key press. The [Chromium registration code](https://github.com/chromium/chromium/blob/148.0.7778.180/ui/base/accelerators/global_accelerator_listener/global_accelerator_listener_mac.mm#L174-L179) uses the shared registration option. Apple's macOS SDK describes the delivery restriction under `kEventHotKeyExclusive` in `CarbonEvents.h`. The native bridge in `src/launcher-command-shortcut-native.h` now checks availability and immediately releases its probe before Electron registers the shortcut. `src/main.ts` retries unavailable choices when settings reload. The Mac rerun verified the conflict and recovery. The registration tests verified one dispatch for a fresh callback after recovery.
2. **Medium · Saving left a prompt to save again.** The editor kept “Shortcut recorded. Select Save Shortcut to apply it.” on screen and in the button’s accessible description. `src/launcher-user-raycast-command-shortcuts.ts` now clears the old prompt on submission. The editor gives retry instructions while a shortcut is unavailable. Component tests and the Mac captures verified both changes.

## Editor States

These are isolated captures of the production editor for **Check Shortcut View**. The surrounding dark window is a test fixture.

- [Recorded draft](recorded.png) shows **Not Set** and the prompt to save. Canceling the first recording and completing the next one left the database empty.
- [Saved while unavailable](unavailable.png) shows the saved shortcut and the retry instruction. The independent helper retained its claim. TockLauncher registered no handler for the occupied key.
- [Active after release](active.png) shows the same shortcut after **Reload Shortcuts**. Reloading the page preserved **Active**. Reopening the database confirmed one saved binding. The editor run issued one save and fired no commands.

## Verification

All 407 checks passed with no skips. The 277 shortcut, installation and bridge tests included a universal native build for Apple silicon and Intel. The other 130 checks cover desktop menus. TypeScript passed. These commands ran from the repository root with Node 24.20.0.

```sh
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --experimental-strip-types --test tests/*shortcut*.test.ts tests/user-raycast-installation-main.test.ts tests/user-raycast-menu-build.test.ts
"$NODE" --experimental-strip-types --test tests/user-raycast-desktop-menu*.test.ts tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-lifetime.test.ts
"$NODE" node_modules/typescript/bin/tsc --noEmit --pretty false
```

The registration test first failed on the incorrect **Active** status and then on retry after release. The editor tests caught the obsolete prompt and missing retry instructions. The focused commands were

```sh
"$NODE" --experimental-strip-types --test --test-name-pattern="Mac exclusive claim" tests/user-raycast-command-shortcut-edit-roundtrip.test.ts
"$NODE" --experimental-strip-types --test tests/launcher-user-raycast-command-shortcuts.test.ts tests/launcher-user-raycast-shortcut-recording.test.ts
```

The package manager began refreshing dependencies during an earlier type check. After stopping that run, the interrupted TUI build was regenerated with `node_modules/.bin/tsc -p tsconfig.json` in `upstream/dsh-TUI`. The parent and nested working trees were checked before publication.

## Scope

The earlier automated check used Electron 42.3.0 with a temporary profile, the production native module, extracted Main handlers, the shortcut editor, and a private settings database. Playwright operated only the offscreen test page. The fixture supplied the selected command, visibility, focus and a counter for command attempts. The subsequent physical check used the packaged launcher with the same native module. Neither check changed the installed app or its settings.

The probe checks availability at registration time. It does not monitor subsequent system changes. The physical run verified recording and delivery across this hold and release. The dedicated extended-display tool was unavailable, so the separate formal run remains open under `tockteam-qwzg.10.4.5`, along with the menu, native fallback and restoration timing checks.
