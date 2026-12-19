# Mac Command Shortcuts

December 19, 2026 · `tockteam-qwzg.10.4.5` · Test revision `c562f264`

**The current launcher returns focus to Cancel in the automated check.** The same check fails with the December 17 launcher code. The formal live Mac check remains open because this session lacks the required `extended_display` launch tool. No new app opened, no shortcuts were registered and no permissions changed.

## Focus After a Warning

One previously fixed issue was reproduced. There were **zero new confirmed findings**.

1. **Medium · A failed command could leave keyboard users without a focused button.** When Desktop requested focus again, [the launcher](../../../src/launcher.ts#L463) could target the disabled run button. Revision `03714e8c` directs focus to **Cancel**. The [new regression test](../../../tests/launcher-command-shortcut-roundtrip.test.ts#L323) verified the fix through the command handler, notification fallback, preload bridge and renderer. The test substitutes a deferred warning for the macOS sheet and uses a simulated document.

The hidden command fails once. The retry panel waits for **Command Could Not Run** to close. **Cancel** takes focus and the run button stays disabled. The test deliberately clears focus and delivers Desktop’s request to refocus the launcher. **Cancel** regains focus. One Esc returns to search without a second warning or command.

Only `src/launcher.ts` varied in the comparison. The test bundled each saved version in memory with the same current dependencies. The file at `a2ceaede` matches the parent of `03714e8c` byte for byte. It failed the second focus assertion. The file at `03714e8c` and the current file both passed. The December 17 [native recording](../2026-12-17-raycast-mac-shortcut-fallback/report.md) shows focus leaving **Cancel** about four seconds after the sheet closed. It did not record the destination or a refocus request, so the reason for that particular change is unknown.

## Earlier Mac Evidence

| Check | Verified From Saved Records | Limit |
| --- | --- | --- |
| Recording and conflict | [Control–Shift–J](../2026-12-17-raycast-mac-shortcut-conflict/report.md) reached only the competing app while held. After release and **Reload Shortcuts**, the original shortcut opened one empty, focused **Test Passphrase** field. | The physical test ran on a private December 17 build. |
| Inputs and silent execution | Three openings showed focused, blank fields. Esc and reload discarded drafts before one submission. A follow-up recorded three successes for three reported Control–Shift–K taps. | The first run timed out. Its 14 callbacks cannot establish a tap count. The follow-up quit normally by app request. |
| Menu ownership | The [original menu](../2026-12-17-raycast-mac-shortcut-menu/report.md) handled its action once after an independent silent command. | The extension supplied **Menu Item Chosen**. The final title was not captured on screen. |
| Failure feedback | One observed [native warning](../2026-12-17-raycast-mac-shortcut-fallback/report.md) opened and closed with notification support deliberately disabled in the fixture. | The separate banner was reported by the operator. Its exact wording remains unverified. |
| Restore timing | [All ten signed launches](../2026-12-18-raycast-menu-live/report.md) restored and closed all 64 buttons. The median longest callback gap was 99.8 ms. | This measures callback scheduling. It does not measure key delivery or supersede the 735.324 ms observation from another method. |

The original partial run, attended trace and follow-up matched the archived files at `a065e6809577239f6bc2b11526807e6fa4211c22` in `.beads/reports/2026-12-17-raycast-mac-command-shortcuts`. Their three offline checks passed. The conflict, menu and warning records matched the [evidence index](../2026-12-18-raycast-overnight/follow-up.json) and the private logs of 41, 22 and 25 events respectively. The three validators rejected 7, 8 and 14 altered records.

I reviewed five saved 3024 × 1898 images. The editor shows [Not Set](../2026-12-17-raycast-mac-shortcut-conflict/recorded.png), [Unavailable](../2026-12-17-raycast-mac-shortcut-conflict/unavailable.png) and [Active](../2026-12-17-raycast-mac-shortcut-conflict/active.png). Both [dark](../../../.agents/uiux/tocklauncher/screenshots/overlay-shortcut-failure-dark.png) and [light](../../../.agents/uiux/tocklauncher/screenshots/overlay-shortcut-failure-light.png) examples show the focus ring on **Cancel**. These images show sample states. A fresh live recording is still needed to track focus through dismissal and reactivation, including the window, the focused control and any change after four seconds.

## Verification

All 497 tests across 57 files passed with no skips or cancellations. TypeScript passed. The initial tally compared top-level results with a total that included nested tests. The corrected check verified 486 top-level results and 497 tests in total. The temporary test directories were removed after their processes exited.

```sh
N=.stage/node-runtime/bin/node
"$N" --experimental-strip-types --test --test-name-pattern='a failed hidden shortcut' tests/launcher-command-shortcut-roundtrip.test.ts
"$N" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/*shortcut*.test.ts tests/user-raycast-installation-main.test.ts \
  tests/launcher-{focus-proof,main-panel-focus,root-refresh-renderer,window-controller,window-ipc,window-registry}.test.ts \
  tests/user-raycast-desktop-menu*.test.ts tests/user-raycast-menu-open-queue-main.test.ts \
  tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-lifetime.test.ts
"$N" node_modules/typescript/bin/tsc --noEmit --pretty false
```
