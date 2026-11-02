# Hidden Verification Windows: Reviewed Source

The source prerequisite is implemented at `0745183c1715c27001ffdd3be860ca96c6557bb6`. The final 13 explicitly selected CPU test files pass all 240 checks, TypeScript noEmit passes, and the independent review applies all three review references with no current findings. This establishes source behavior; actual Electron/macOS behavior remains unverified.

This report supersedes the finite-acceptance statement in the [initial 188-check report](../2026-11-02-hidden-verification-windows/report.md). That report and its evidence remain unchanged as intermediate history. Independent review subsequently found four P2 issues, all fixed before this final source assessment.

## Implemented Behavior

- `TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF=1` requires an explicitly identified development build, inactive mode, denied effects, connected parent IPC, and a valid 64-character lowercase hexadecimal nonce. Other explicit flag values, packaged requests, and installed first-use combinations reject.
- Owned windows can be created and loaded while Main and the launcher controller suppress activation, show, showInactive, focus, maximize, and fullscreen presentation paths. Ordinary, legacy inactive, and packaged first-use behavior remain covered.
- Main guards shell external/path/reveal operations and native dialogs. Picker, microphone, print, path, reveal, and dispatch availability reject hidden mode. Action dispatch rejects before provider execution, tray visibility stays off, and hidden browser callbacks cannot launch an external browser.
- Hidden startup suppresses the application menu before window creation, and the menu builder returns before constructing roles or callbacks. Startup failure also waits for readiness if needed and suppresses the menu before loading its error splash. Ordinary menu roles, installation, argument forwarding, and error details remain covered. Electron documents that passing null suppresses its otherwise automatic default menu. [Electron Menu API](https://www.electronjs.org/docs/latest/api/menu)
- The existing authenticated focus-proof channel carries copied, frozen visibility/fullscreen/maximized/bounds facts for up to 32 windows. Show, maximize, and fullscreen events latch violations, including transient events and late teardown events; the counter saturates at 64. The client rejects missing, malformed, sparse, mismatched, visible, fullscreen, maximized, or faulted native state.

## Regression Evidence

| Phase | Genuine Pre-Fix Result | Following Result |
| --- | --- | --- |
| Native effects | 20 cases: 10 ordinary pass, 10 hidden failures; expanded to 32 with 16 ordinary pass and 16 hidden failures | Same 32-case source passes; forwarding coverage then raises the focused suite to 232 passes |
| Application menu | 48 cases: 46 pass, 2 hidden menu failures | Same test source passes within the 236-check focused suite |
| Startup error menu | 52 cases: 50 pass, 2 hidden failure-path assertions fail | Same test source passes within the final 240-check focused suite |

The [final quality record](hidden-native-menu-final-quality-06.json) preserves the actual final test and typecheck returns, exact selectors, runtime and all 14 source/test pins. The [startup-error RED](hidden-native-menu-red-06.json), [menu RED](hidden-native-menu-red-05.json), and [expanded effects RED](hidden-native-effects-expanded-red-03.json) preserve the failures before their product edits. Test snapshots and source patches are retained beside them. The original effects draft was corrected before its first execution and is retained as an unexecuted draft.

[Review01](hidden-verification-independent-source-review-01.json) found external-launch and native dialog/permission gaps. [Review02](hidden-verification-independent-source-review-02.json) found the application menu gap. [Review03](hidden-verification-independent-source-review-03.json) found the startup-error branch. [Review04](hidden-verification-independent-source-review-04.json) records all four findings as resolved and reports no current findings. The reviewer inspected source and did not independently rerun the tests or typecheck.

The [source custody record](hidden-verification-follow-up-source-custody-01.json) preserves the three follow-up commits and actual commit/staging returns. Those commits follow the four initial admission/controller/protocol/Main commits. Five implementation files and nine test files comprise the cumulative source change. The earlier inventory, quality snapshots and pending-review annotations describe their capture time and are historical, rather than final acceptance records.

## Remaining Work

`tockteam-1i1h.1` covers this source prerequisite only. The parent issue still needs permitted real hidden-window verification and investigation of the original fullscreen incident. The legacy raw settings producer is unchanged and remains ineligible for execution under the handoff requirements. Actual producer integration, screenshots, native UI behavior, build/package, installed acceptance, and human acceptance are not established here.

No Electron application, native menu, browser, screenshot, build, package, or installed app was run for this source work. The required supplied extended_display tool with an owned CDP session and complete stop/cleanup is unavailable; no fallback was used. No retired process handles or earlier human interactions were replayed. The broader 37-group, 131-clause goal with exactly three exclusions and the approved extras remains incomplete.
