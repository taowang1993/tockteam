# Mac Shortcut Fallback Dialog

**Passed on Sidecar on December 17, 2026.** One Control–Shift–Y activation caused the intended test failure. macOS displayed a warning attached to TockLauncher. The operator confirmed the heading **Command Could Not Run**. The warning closed, and the command did not run again during the remaining 4.95 seconds of observation.

## What Appeared

1. The launcher started hidden on the extended iPad. Only **Check Shortcut Failure** had a test binding. The app recorded one automatic invocation, one `no-view` session and the expected startup error.
2. A 260 × 234 point native warning appeared inside the 750 × 475 point launcher. The app recorded the start and end of the sheet 17.512 seconds apart. The warning configuration specified **OK** and “Review the extension in TockLauncher, then try the shortcut again.” The operator confirmed the heading. The observer did not record which input closed the warning.
3. After dismissal, **Check Shortcut Failure** fit within the launcher. It showed “Could not run this command. Use the shortcut again to retry.” **Open Command** was disabled. **Cancel** had focus on the first sample. About four seconds later it no longer had focus. The observer did not track the new target or the cause.

## Scope and Verification

The temporary build of `a2ceaede` simulated unavailable notifications only for shortcut failure feedback. It observed the launcher window’s native sheet events. The production ownership checks, launcher presentation, warning and dismissal logic were unchanged. No macOS notification setting changed. The [event record](result.json) contains the exact source substitution, build hashes, observations and cleanup checks. Of 208 compiled files, 206 matched the [preceding menu build](../2026-12-17-raycast-mac-shortcut-menu/report.md). Only `main.js` and its source map differed.

The app ran with a private profile, a temporary bundle identifier and local ad hoc signing. The observer used the test app’s own loopback connection and sampled only that app’s windows. It generated no system input. The launcher measured 750 × 475 CSS pixels at 2× scale on a nonmirrored Sidecar display.

All 28 focused tests passed on the original code. The original and temporary functions also passed the same eight simulated scenarios each, including a changed launcher owner and a rejected dialog. Replay rejected 14 altered event records.

```sh
.stage/node-runtime/bin/node --experimental-strip-types --test tests/launcher-command-shortcut-main.test.ts tests/launcher-command-shortcut-roundtrip.test.ts
```

The app exited with code 0 and no launcher errors. All 11 tracked process groups stopped. The supervisor checked for open files and removed the temporary build, test installation and profile. Control–Shift–Y and Option–Space were available again. Both default link handlers were unchanged.

This result covers the native fallback when notification support reports unavailable. The dedicated extended-display tool was unavailable. Formal display verification and the separate 735.324 ms menu restoration timing check remain open under `tockteam-qwzg.10.4.5`.
