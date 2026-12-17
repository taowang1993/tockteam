# Mac Shortcut Conflict and Recording

TockLauncher now keeps **Control–Shift–J** saved as **Unavailable** when another process owns the shortcut. Once the other process releases it, **Reload Shortcuts** switches the saved binding to **Active**. The user can continue without another recording or save.

An isolated Mac run verified the change on December 17, 2026 at revision `f498a0e3`. The [results](result.json) include the native checks, test counts, screenshot hashes and cleanup checks. The physical keyboard test is still open.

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

The Mac check used Electron 42.3.0 with a temporary profile, the production native module, extracted Main handlers, the shortcut editor, and a private settings database. Playwright operated only the offscreen test page. The fixture supplied the selected command, visibility, focus and a counter for command attempts. The test observed a connected Sidecar display. No desktop keys were sent or monitored. There was no change to the installed app or its settings.

The probe checks availability at registration time. It does not monitor subsequent system changes. Callback tests exercise the command path separately from macOS hardware input. Physical recording and delivery across the hold and release still need a guarded run on a fresh build. This evidence leaves the remaining menu, fallback and restoration checks unchanged under `tockteam-qwzg.10.4.5`.
