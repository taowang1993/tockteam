# Keyboard and Preferences Check Preparation

Two operator sessions are bound to the signed 6c2a1de1 application archive with a separate test bundle identifier. The one-use iPad installation is staged and its signature, form fixture, and guide passed file checks. The preferences and search fallback runner verified its six private fixtures and will create its own disposable installation after interactive approval. Both runners rejected a launch attempt without their required approval.

The sessions cover eight compatibility items. The iPad session verifies the physical keyboard, spoken VoiceOver, and focus in forms, actions, confirmation, and dates. The preferences session verifies chooser announcements and focus, command-initiated preferences, and the saved search fallback. Each still needs its own approval and human observations. The Mac menu check has its own session.

## Sidecar Preparation

On November 29 macOS reported Sidecar as the only extended display. The keyboard and VoiceOver check reuses the unclaimed test copy and private profile from signed build `6c2a1de1`. The Sidecar runner verifies the staged fixture and 17,846 protected files before launch. Eight display cases passed. Its launch guard also refused the earlier configuration and a run without fresh approval.

The test window is still closed. The live session requires fresh approval, physical keyboard input, and VoiceOver observations. [Sidecar Check Receipt](sidecar-preparation.json)

## Sidecar Launch Recovery

The first approved Sidecar run started the test process and stopped before the form became ready. The original supervisor confirmed process retirement and matching default link handlers. The failed app copy, private profile, and runner directory were removed after their identities and contents were checked. The failure receipts and signed source package are available.

The launch runner resolved an older process checker from the main checkout. A real detached test process reproduced both observation and retirement failures when the Mac reported a process owned by `nobody`. The signed source contains the corrected checker. Both launch imports now resolve to it, and the same detached test passed observation and retirement. The original run grouped its errors in one report.

The replacement copy passed its deep signature and fixture checks. File verification matched 17,846 protected files and the Sidecar display. Both approval refusals passed. Physical keyboard and spoken VoiceOver verification await a freshly approved launch. [Recovery Evidence](sidecar-recovery.json)

## Corrected Sidecar Operator Run

On November 29 the corrected signed app opened Keyboard and VoiceOver Check on the iPad. The command reported Color focused. The Mac reported the full 750 × 475 launcher window on the extended display. The recorder kept all 15 counters at zero until the session timed out. Physical keyboard operation and spoken VoiceOver remain unverified.

The original run retired all 1,299 observed actors and recorded both default link handlers unchanged. The recorder watcher included the private profile path in its process arguments, which held automatic deletion. After the watcher exited, a separate ownership check removed the disposable app, its private profile and its scratch directory. The zero-count recorder, terminal reports and signed source package were preserved. Future watchers can resolve the recorder path inside the process using the preparation manifest. [Operator Run Evidence](sidecar-operator-result.json)

## Fresh Sidecar Copy and Recorder Check

A new one-use Sidecar copy of signed build `6c2a1de1` passed its deep signature, fixture, and 17,846 protected-file checks. The supervisor refused the prior configuration and a launch without fresh approval. All six preparation processes retired. macOS reported Sidecar as the extended display during the file check. The test app is still closed.

Seven recorder checks passed with archived and synthetic data. The watcher resolves the private profile path inside its own process so it can exit without holding automatic cleanup. The signed confirmation guard accepts the fixture's exact request with its remember option. Live keyboard input, the two dismissals, and spoken VoiceOver remain unverified. [Readiness Evidence](sidecar-ready.json)

## November 29 Live Sidecar Check

The signed 6c2a1de1 check opened on Sidecar at 1:46 p.m. Shanghai time with Color focused. The test recorded a Green search and choice. In the next command visit, Green was still selected, Blue remained after Red was removed, and **Record Search Choice** ran once. The same visit recorded both toast actions and one confirmation dismissal. The test profile stored the dismissal for the exact command.

The built-in recorder expected one command visit and rejected the second. The independent snapshots preserved both visits. The run reached its deadline at 2:15 p.m. The repeat confirmation, date callbacks, physical key routing and spoken VoiceOver are still open. All 1,251 observed processes retired. The temporary app, profile and scratch directory were removed, and the default link handlers matched. [Live Sidecar Evidence](sidecar-live-results.json)

## Remaining iPad Checks

The follow-up carries forward the recorded picker, action search, and toast results. The saved dismissal was restored byte for byte in the new private test profile. The guide covers the confirmation replay and two date checks, with room to report VoiceOver announcements and where focus returns.

The test gives the operator 45 minutes from form readiness. Six file-only checks covered the two-visit regression, exclusion of the old dismissal from new results, the restored state, and the timer. The current signed copy passed its file checks and remains unclaimed. [Continuation Readiness](sidecar-continuation.json)

## November 30 Continuation Session

The follow-up opened on Sidecar at 12:37 a.m. Shanghai time and reached its 45-minute deadline at 1:22 a.m. The Mac reported VoiceOver off during the wait and locked before the window closed. The final recorder captured zero callbacks. The restored dismissal matched the prior saved choice, and the earlier picker, action search and toast results remain available.

The app, temporary profile and scratch directory were removed. All 2,454 observed processes retired and both default link handlers matched. Confirmation replay, date interactions and spoken VoiceOver remain open. [Continuation Result](sidecar-continuation-live.json)

## Next iPad Session

The fresh signed copy passed its file and signature checks. The launch checks that the Mac is unlocked, Sidecar is active and VoiceOver is on before the form opens. The earlier results and saved dismissal are carried forward. The 45-minute window starts at form readiness. [Retry Readiness](sidecar-continuation-retry.json)

## November 30 iPad Retry

The window was fully on Sidecar with VoiceOver enabled. The app recorded the repeat confirmation and all-day Form Date submission. It recorded the Action Date choice as **All Day**. The app quit normally after four minutes. All 247 observed processes retired. Both default link handlers matched, and the app, profile and scratch folder were removed.

The guide omitted the **All Day** setting for the timed choice. The parser preserves explicit midnight in **Date and Time** mode and returns a calendar date in **All Day** mode. All 49 focused checks passed with the reviewed Mac process checker. The follow-up can use \`tomorrow at 10am\` with **All Day** off and carry forward the two recorded callbacks. The spoken announcements and focus observations are still pending. [Retry Results](sidecar-continuation-retry-live.json)

## iPad VoiceOver Pass by User Acceptance

On November 30 the user accepted the spoken VoiceOver portion of the iPad check as a pass. macOS reported VoiceOver on during the run. The spoken announcements are unavailable. The live timed Action Date and the physical focus observations remain separate acceptance steps. [User Acceptance](sidecar-voiceover-acceptance.json)

## Timed Pick Action Date and Cancel

In headless Playwright, the archived launcher and extension worker from signed build 6c2a1de1 delivered explicit midnight and 10 a.m. selections to the test extension as **Date and Time**. The test matched both exact instants. Moving focus to **Cancel** with a pending typed draft emitted a date selection.

The source fix at ca191eed keeps a PickDate draft unsubmitted while focus moves. In the patched view, Cancel discarded the draft and returned focus to **Pick Action Date**. Both timed choices still reached the signed extension worker. The regression failed before the change, then passed. All 63 focused tests and TypeScript passed. The Cancel fix awaits the next coordinated signed build. [Verification Records](timed-action-date-and-cancel.json)
