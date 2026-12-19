# Mac Menu Actions

December 19, 2026 · `tockteam-qwzg.8.14.2` · `efba1585`

**All four actions ran exactly once.** The test extension recorded the expected action and click type each time. Each action used a separate worker. All four workers and their process groups exited at idle. This check found **zero new product defects**.

## What the Menu Showed

![Menu Check before opening](ready.png) ![Menu Check while open](open.png)

The [first menu](menu.png) showed **Standard Action** above **Secondary Click**. **Option Action** took the first row while Option was held. **Standard Action** returned on the next opening. The button looked identical across all four openings and matched its original screenshot after each close.

| Selection | Highlight Just Before Selection | Recorded Event |
| --- | --- | --- |
| Standard Action | ![Standard Action highlighted](standard.png) | One `left-click` |
| Option Action | ![Option Action highlighted](option.png) | One `left-click` |
| Secondary Click | ![Secondary Click highlighted](secondary.png) | One `right-click` |
| More Actions → Nested Action | ![More Actions highlighted](more.png) | One `left-click` on **Nested Action** |

I reviewed 25 screenshots of the native menu and button on the extended iPad display at 2×. The menu first opened through the test app’s Accessibility control. The person at the Mac made all four selections. The click types come from the extension’s event records.

**Capture limitation.** The observer saw a second window open beside **More Actions**. macOS returned a combined 606 × 234 image for the two windows during the fourth opening. The capture tool expected either 380 × 234 or 236 × 68 and discarded the combined image. The last menu screenshot shows the parent row. The window record and the **Nested Action** callback confirm the selection. The submenu text and highlight could not be reviewed visually.

## Setup and Cleanup

The locally signed arm64 build of TockTeam Desktop 0.1.14 ran with an isolated profile and one saved test menu. The launcher used the dark theme with no skin and hid before the check. The menu used `MenuBarExtra` from `@raycast/api`. Each handler updated the command metadata and saved the choice, event type and worker ID in the test extension’s local storage.

The build passed **222 focused tests**. A separate SDK rehearsal also returned the four expected events. The [record](result.json) separates the rehearsal from the live results and includes test arguments, build identifiers, capture hashes and cleanup times.

An earlier reservation expired before launch and its temporary build and installation were removed. The first live run timed out with no selections. The restart finished on the fourth selection. Disabling the extension removed **Menu Check**. The app exited normally with zero recorded errors. Both live runs removed their temporary installations, profiles and builds. The registered link handlers stayed unchanged.

This check covers the four menu interactions on the local Mac build. Keyboard equivalents, VoiceOver speech and release approval have separate requirements. The [October native checks](../2026-10-26-raycast-native-menu.md) cover locally constructed keyboard events. The December 14 Sidecar report at `68d8cfbf` records earlier keyboard checks and what the operator heard when opening the menu.

## Offline Verification

Run the following from the repository root to check the event sequence, cleanup records and seven original images without opening TockTeam.

```sh
python3 -IB .beads/reports/2026-12-19-raycast-mac-menu-actions/verify.py
```
