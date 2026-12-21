# Mac Menu Actions and Accessibility

December 21, 2026 · `tockteam-qwzg.8.14.2` · [Measurements](results.json) · [Offline verifier](verify.py)

**All eight sample actions reached the intended extension exactly once.** The shortcut checks used offscreen Mac menus. The remaining check is to hear VoiceOver read the refreshed menus and try the shortcuts on a physical keyboard in the rebuilt desktop app.

## Confirmed Findings

Three defects were reproduced and fixed.

1. **High · A queued selection could run a different action.** In [user-raycast-menu-action-keys.ts](../../../src/user-raycast-menu-action-keys.ts), an untitled row could change its only name from “Open Project” to “Close Project” while the menu refreshed. The previous selection ran the replacement callback. The fix checks the name of the row, its parent menus and its primary action for an Option alternate. During loading the old selection waits. If its original name returns, it runs once. If the change persists, the menu shows **Reopen the Menu** and sends nothing. Titled items can still change help text, and different hints cannot make duplicate rows safe to run. The [controller tests](../../../tests/user-raycast-menu-prepared-controller.test.ts) and [matching tests](../../../tests/user-raycast-menu-action-keys.test.ts) passed.
2. **Medium · Icon-only controls lacked accessible names.** The AppKit button in [user-raycast-menu-native.mm](../../../src/user-raycast-menu-native.mm) returned an empty accessibility label even with the tooltip “Mac Menu Actions”. Buttons and items now use their visible text, then their tooltip. An unnamed control gets **Extension Menu**, **Submenu** or **Menu Item** as appropriate. A row keeps separate help when it adds information. The [AppKit test](../../../tests/user-raycast-menu-appkit.test.ts) confirmed that the names update and that the visual titles of icon-only controls remain empty.
3. **Medium · Popups lacked the names of their controls.** In [user-raycast-menu-native.mm](../../../src/user-raycast-menu-native.mm), labeling the button still left the popup unnamed. The popup and its submenus now carry the names of their corresponding controls. AppKit returned **Mac Menu Actions** and **More Actions** in the fixture, then **Projects** and **Recent Projects** after a refresh.

## What Ran

- **Package and SDK.** An isolated, locally signed Mac build of `c4e40f58` passed strict deep signature verification before and after the exercise. Its bundled Node runtime, SDK and worker ran a first-party test extension twice per shortcut, first with titles and then with an icon-only button and Option row. Each of the eight runs produced one matching outcome, metadata update and stored choice. The workers exited. A repeated callback from an old menu after a refresh or closure dispatched nothing.
- **Keyboard.** All 17 process-local key combinations reached their expected targets on titled, icon-only and restored menus. In the disabled state, no callbacks ran. AppKit can consume a disabled shortcut, so the test counts actual callbacks. The checks covered the Option alternate, a nested item, Control–Shift–J, arrows, navigation, Return, Tab, Escape, Backspace and Forward Delete.
- **How the checks connect.** The [windowless test](../../../tests/fixtures/user-raycast-menu-appkit.mm) compiles the production AppKit menu code and mounts it on a detached status button. It records the action ID at the native callback boundary. The SDK exercise supplies the corresponding generation, ID and primary click type to the desktop controller. This verifies each side of that boundary separately. No input events were posted to the system. The signed Electron app stayed closed.
- **Build and regression.** The signed build and two clean builds of `bdbc3620` matched across all 208 outputs. The later commit corrected a TypeScript assertion in a test. Type checking passed. All 225 focused tests passed on both revisions. These runs overlap the broader checks.

| Local shortcut | Action | Titled button | Icon-only button |
| --- | --- | --- | --- |
| ⌘K | Standard Action | 1 result | 1 result |
| ⌥⌘K | Option Action | 1 result | 1 result |
| ⌃⇧J | Another Action | 1 result | 1 result |
| ⌃⌘M | More Actions → Nested Action | 1 result | 1 result |

## Overnight Coverage

The long run ended at 7:53 AM local time. It tested the accessibility changes on `6b6eeaf6` before the separate queued-selection fix. Over 7½ hours the controller created and closed **10,800** menu handles, examined 27,000 native menu snapshots, exercised 108,000 local key events and verified 1,350 cancellations. It checked capacity at 32 pending actions, dismissal, replacement, resumption, stale callbacks and the disabled retry row.

The expanded check on `c4e40f58` added changed icon-only actions, parent menus, Option primaries and the return of the original name during loading. **36 cycles** covered 105 snapshots, 420 local key events, 12 expected retry messages and three cancellations. This shorter check is the evidence for the new matching rule. The counters for native matches and controller dispatches differ because the driver selectively forwards matches and repeats one to test queue capacity.

The broader run on `6b6eeaf6` passed 7,209 checks across 951 files and skipped 47 conditional cases. A previous artwork-test fingerprint stopped the first follow-up. After verifying the committed change in `4f396b99`, the Mac follow-up on `bdbc3620` passed 38 of those cases plus eight nested checks. The nine remaining cases cover Linux and an external translation service. All 250 named compatibility cases are included in these results. The Mac idle check kept the host channel active for 305 seconds before disposal.

## What Still Needs a Live Mac

Actual VoiceOver speech, physical shortcut handling and the separate 64-item menu restore timing remain open. The [December 19 screenshots](../2026-12-19-raycast-mac-menu-actions/report.md) show the earlier live menu. The changes here affect accessibility information and action matching. The offscreen checks created no visible menu to photograph. Restart Electron with the rebuilt code before testing speech or physical keys.

The test supervisor verified that each temporary package, catalog, profile and build directory it created was idle and removed. No release was published or installed.

## Verification Commands

Run from the repository root on macOS with the staged Node runtime and Xcode command-line tools. The measurements include the complete 20-file focused test command, individual result counts and source fingerprints.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-menu-appkit.test.ts
.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-menu-action-keys.test.ts tests/user-raycast-menu-prepared-controller.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
python3 -IB .beads/reports/2026-12-21-raycast-mac-menu-actions/verify.py
```

The offline verifier checks the saved measurements and pinned Git inputs. It does not launch an application or repeat the overnight run.
