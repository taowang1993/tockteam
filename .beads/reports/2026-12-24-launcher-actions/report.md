# TockLauncher Action Review

December 24, 2026 · [26 screenshots](review.html) · [Evidence by clause](checks.json) · [Verifier](verify.py)

**Actions meets its component criteria.** Of the nine entries carried over from the [prior review](../2026-12-23-launcher-acceptance/report.md), only `.8.9` qualifies for closure from this work. All 43 descendant issues were already closed. Release approval remains withheld.

The earlier decision required the current Desktop and installed checks together. The file actions now have native delivery records from the same compiled package as those checks. In the [check inventory](../2026-12-23-launcher-acceptance/review.json), A02 and A03 belong to Actions. The physical checks belong to global shortcuts and release approval. Closing Actions leaves those requirements in place.

## What Ran

Three fresh ad hoc builds for Apple silicon used [161efa41](https://github.com/taowang1993/tockteam/commit/161efa41b0a37c83b18b6375ad5b2d1842fc4e23). Their 208 compiled outputs and application archive matched the [corrected Desktop and installation checks](../2026-12-24-launcher-desktop/report.md). The same archive passed 46 Desktop checkpoints, the 15 signed command cases including expected refusals, and the local installed smoke. The [27 hosted installation checks](https://github.com/taowang1993/tockteam/actions/runs/51499196902) cover 12 on macOS, seven on Windows and eight on Linux. I revalidated the records. Only macOS ran the native actions here.

All **1,257 focused tests** passed across 145 files, with zero skips. These cover files (309), actions and application lookup (563), selection and paste guards (134), offline cleanup (24) and shortcuts (227). The separate source review matched all 250 named cases, including 33 for Actions. The two totals overlap.

## Results by Behavior

- **Open and Open With** · The current, legacy and direct API routes each delivered the same 73-byte sample exactly once to a named viewer. The current and legacy choosers each looked up and opened that viewer once. The check matched each request and reply with its command, its acknowledgment and the viewer's file path and bytes. [Open](review.html#open) · [Choose an Application](review.html#choose)
- **Actions inside a command** · Search moved the highlight, cleared stale results, found an item beyond the first 16 and restored focus on Escape. The detail shortcut fired once. The submenu opened twice by shortcut and loaded lazily once. The form kept the draft, language, tags and region across navigation, then submitted the expected values in order. [Action Search](review.html#actions) · [Submenus and Forms](review.html#submenu)
- **Default viewer and foreground ownership** · A02 delivered one exact document to the resolved default viewer for a unique test type. A03 filled the gap at clause 84. The original view kept A, the menu and a new view saw B, and the menu followed the return to A. Cancellation and loss of ownership both rejected the pending read. Both helpers exited. These checks ran the packaged public SDK worker, native helper and command manager with a separate matching Electron dispatcher. The [restricted Desktop driver](../../../src/main.ts) allows only the specific chooser lookup in the file test. The default and foreground checks ran separately under the [SDK procedure](../2026-12-21-raycast-automatic-checks/report.md).
- **Previous native evidence** · The 20 Action clauses cover indices 41–54 and 82–87 in the [versioned ledger](../2026-12-18-raycast-overnight/ledger.json). I checked all 20 cited historical records, 13 from Git and seven from local archives. They include both browser callbacks, three restored Trash items, date callbacks, all 17 common shortcut definitions and the original six bundled values. The earlier [Finder](../2026-12-19-raycast-finder-sdk/session.json) and [paste](../2026-12-20-raycast-installed-access-retry/proof.json) results remain scoped to the approved fixtures. This review did not move personal files, change permissions or reconnect an account.

Each test used a new, isolated installation or disposable SDK directory. All 120 observed app processes across the five successful Desktop runs exited. The test viewers were stopped, temporary registrations removed and all owned app copies, build trees and profiles removed. The 26-image gallery contains only test states. I excluded initial application lists and viewer windows. The published images use dark mode without a skin at 1512 × 949 CSS pixels and 2× scale. Desktop and mobile layout checks passed at 1512 and 390 pixels wide.

## Confirmed Findings

**One test setup issue was confirmed.** No product defect was confirmed in the tested Apple silicon flows.

1. **Medium · The test could stop before Open With appeared.** On a new copy, the test called `Contents/Resources/app.asar.unpacked/dist/user-raycast/applications-helper` before launching the app. That attempt stopped at 5,138 ms and cleaned up. On the second build a separately timed helper call took 21,770 ms. The bounded repeat took 82 ms. Both chooser actions then passed. For the third build, I checked viewer registration with a separate file containing the identical helper bytes. The first use of the installed helper was inside the launcher. The current and legacy actions took **145 ms and 153 ms** from the menu click to the observed lookup reply. Both delivered the document once, and all 13 launcher captures and two receiver images matched the previous run. This resolves the test setup for this run. The [five-second product limit](../../../src/user-raycast-application-helper.ts#L63) is unchanged.

## Unverified Behavior

- **Timing** · The measurements identify when the delay occurred. Its underlying cause and behavior on other machines are unknown.
- **Intel helper** · The arm64-only app passed strict signature verification. The [two-architecture helper](../../../scripts/user-raycast-applications-build.mjs) matched the compiled input. Its arm64 code passed a separate signature check. Its x86_64 code was unsigned, so the all-architectures check failed. No Intel runtime or distribution-signing result is claimed.

## Eight Entries Still Open

- **Linear cleanup** (`.6.6`) remains blocked. The [September record](../2026-09-30-linear-readonly-ready-now.md) saved a warning with no reason or exit status. The manager began recording reasons [the next day](https://github.com/taowang1993/tockteam/commit/3625701d898c3f0140620d794d161279c608cb25). I checked 11,901 report versions and seven local summaries. The [later HTTP 401](../2026-10-01-linear-readonly-cleanup-status.md) cannot identify the earlier cause. No user sign-in is needed.
- **Global shortcuts** (`.10.4.5`) has six physical checks, H12–17. H09–11 separately cover the two Session Toast buttons and focus after dismissal. These nine observations are shared across the remaining work. The requested VoiceOver skip, H08, stays recorded as skipped.
- **Selected text, Finder selection and paste** (`.8.33`, `.8.34`, `.8.35`) retain the native permission and human acceptance requirements. Simulated refusal does not establish real denial under clause 81.
- **Coverage, final compatibility review and release** (`.8.4`, `.8.5`, `.7`) remain open for shared requirements, including clause 130. No new exclusions were added.

## Verification

Run these commands from the repository root with full Git history. The verifier checks the saved evidence, its source files and the gallery. It performs no native actions.

```sh
python3 -IB .beads/reports/2026-12-24-launcher-actions/verify.py
python3 -IB .beads/reports/2026-12-24-launcher-desktop/verify.py
node scripts/ueli/installed-evidence.mjs --release
```
