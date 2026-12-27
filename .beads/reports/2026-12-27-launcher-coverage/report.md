# TockLauncher Coverage Reconciliation

December 27, 2026 · [Source catalog](../2026-12-18-raycast-overnight/compatibility.json) · [Test results](cases.json) · [Verification record](../2026-12-26-launcher-verification/report.md)

**Clipboard Paste is closed. Three tasks remain open.** The December 27 tracker also shows five open parent records that group this work. The signed [Mac Paste check](../2026-12-26-launcher-verification/clipboard-paste-live.json) verified one insertion in the intended document and preserved the selection in the other document.

I reconciled the [131 clauses in 37 groups](../2026-12-18-raycast-overnight/ledger.json) with their source files and evidence. **All 250 named source tests passed** at `dcbe23f5`. I also verified all [27 installation records](#hosted-installations-for-clause-129) from the earlier `a365f6bd` run. The [December 27 follow-up](#december-27-follow-up) repeats the source checks and verifies a new signed Mac package at `1594c80c`. Each result applies to the revision and environment tested.

## Outstanding Evidence

| Open Task | What Still Needs Review |
| --- | --- |
| Coverage (`.8.4`) | The [December 23 decision](../2026-12-23-launcher-acceptance/report.md) keeps clause 130 open. Verify the [updated notices](#notices-and-attribution-for-clause-130) in a fresh installation and complete the human review of licensing and supported features. |
| Final review (`.8.5`) | Review the [Mac permission checks](#mac-permissions-and-receivers) and [artwork checks](#image-sources-masks-and-appearance) against the final build before approval. A real Copy or Clear denial, artwork in an open native menu and artwork in a full modal confirmation remain unverified. |
| Release (`.7`) | Coordinate the [release checks](#release-requirements) on one revision and record the final decision. Two of four prerequisites remain open, compatibility (`.8`) and sign-in (`.6`). |

The owner’s VoiceOver skip and notification waiver stand. Linear remains restricted. No repeat keyboard check is requested.

## December 27 Follow-Up

At `1594c80c`, **119 focused tests passed** and one test for unsupported FilePicker hosts was skipped on macOS. TypeScript and package feasibility checks passed. The [reinstall checker](#confirmed-findings) now rejects a changed search setting. The package includes the [updated Google Translate notices](#notices-and-attribution-for-clause-130).

The [local Mac suite](followup.json) ran 7,979 tests across 1,088 files. **7,931 passed, 48 skipped and none failed.** Separate runs passed 37 of the skipped tests, including all 27 controlled runtime checks. Eight have earlier Linux results and three service tests remain unrun. The [250 named tests](#named-tests) all passed again, 237 in the main run and 13 in separate runs. These counts overlap.

I built in isolation after a test picked up an older Google Translate archive in the existing `dist` directory. That directory was left untouched. The source and Desktop builds each matched all 208 files in the [corresponding December 26 inventory](#build-and-staging-evidence-for-clause-128). The 21 differences between layouts were unchanged. I verified the [signed Mac package](#desktop-evidence-for-clause-129) before removing it.

The [27 earlier records](#hosted-installations-for-clause-129) still validate at `a365f6bd`. The release check requires a fresh run after changes to `THIRD_PARTY_NOTICES.md`, `scripts/check-installed-report.mjs` and `scripts/launcher-packaged-smoke.mjs`. The local check did not launch or install the app.

## Named Tests

I checked each exact title against the retained December 26 results. The main suite accounted for 237 titles. Nine focused files had 158 passing tests, including the other 13 named titles and nine already counted in the main suite. The two runs shared an identical 208-file build manifest. The main suite reported 7,926 passes and 48 skips. The [earlier review](../2026-12-26-launcher-verification/results.json) accounts for 45 skips in separate checks and leaves three optional service checks unrun.

The [extract](cases.json) records the originating log digest and one-based line number for each pass. Match the exact title to the catalog to find its test file. The main suite reports titles, so the file association uses title uniqueness across the catalog. Focused results also match the file passed to the test runner. Raw logs remain private.

## Source Ownership

The [file inventory](ownership.json) follows the Tinycast scope pinned at `6fc6aa1b`. It combines 758 frozen paths with 217 cited paths. They share 177 paths, for **798 distinct files**. I compared all 798 working files with the tested revision. All matched. This review only adds records under `.beads/reports`. It grants no ownership of other work in the checkout.

- **October freeze → source review.** At `dcbe23f5`, 425 paths differed from `46463044`, including 403 of the original 758 pins. Two additions were absent in October, `src/user-raycast-bundle-files.ts` and `src/user-raycast-build-tools.ts`. For each difference, `fromFrozen` lists the earlier Git blob and the latest first-parent commit integrating that path. An absent file has a null blob.
- **December 18 → source review.** Of 83 changed files, 21 held citations. I relocated 81 references using matching lines and their surrounding blocks. All 510 identifiers still match their December 18 text at 508 distinct locations. Compared with the earlier catalog at `2e901729`, only `e315` differs. Its test timeout increased from 20 to 45 seconds.
- **Hosted installations → source review.** Two of the 798 paths changed after `a365f6bd`, both tests. The complete comparison outside reports adds two documentation files and four installation evidence files. The 27 hosted records retain their original revision.
- **Source review → signed Paste check → tracker decision.** All 798 blobs match at `dcbe23f5`, `3e7be110` and `a6107367`. The source review and the tracker decision differ only in reports. This comparison establishes file identity. Each run retains its own scope and date.

I also checked the [five November corrections](../2026-11-06-raycast-current-member-semantics/launcher-current-member-source-semantic-corrections-01.json) for clauses 73, 76, 80, 83 and 84. Their 22 supporting citations point to 21 distinct lines across six files. All 21 still occur exactly once in their respective files. Six surrounding blocks changed. The December catalog uses different starting points for these behaviors. For example, `e278` points to [request dispatch](../../../src/user-raycast-manager.ts#L421-L428). The [cancellation branch](../../../src/user-raycast-manager.ts#L413-L420) above it removes a pending request and aborts it.

Use the `lines` map under each path to look up the one-based location of a reference in the tested revision. `fromDecember18` and `fromHosted` contain previous blobs only for paths that changed.

## Clause and Tracker Inventory

The [coverage ledger](coverage.json) keeps the original clause numbers, 0–130. For a clause, use its source and test IDs in [ownership.json](ownership.json). Its `passedCases` numbers are one-based positions in the `passed` array in [cases.json](cases.json). The 629 citation entries represent 628 distinct pairs. Clause 54 repeats `e121`. The verifier checks both directions, including that duplicate.

The frozen catalog lists **121 implemented within the cited scope, two partial, three excluded and five acceptance checks**. Those classifications describe the original inventory. The current source tests exercise all 131 entries, including the expected refusal paths. The separate scope limits still apply to reserved sign-in handlers, unsupported Raycast services and claims of general Store or platform support.

I compared all 104 historical records with their SHA-256 digests and observed lengths. Sixty were available from Git and 44 from the local evidence archive. One early record for clause 90 omitted its original size. The preserved Git file has 6,596 bytes and matches the original digest. The offline verifier rereads the 60 Git files and checks the other 44 against the pinned metadata.

The two historical columns answer different questions.

- `earlierBranch` preserves listed scenes for 90 Desktop and 83 installed clauses on the earlier branch. They overlap on 83 clauses.
- `archivedScenes` includes the broader December 14 review, with listed Desktop and installed scenes for 124 clauses. Its seven gaps were 80, 84, 105, 106, 108, 128 and 130. Neither column is a new run on December 27.

I matched the [December 23 inventory](../2026-12-23-launcher-acceptance/review.json) against the tracker on December 27. Of 34 directly linked issues, 30 are closed. Three tasks and one parent are in progress. The six adjacent controls are tracked separately. Five are closed and the shortcut parent remains open. The full tracker has five open parent records, counted separately from the three tasks.

### Evidence Outside the Scene Index

The [broader archive](archive.json) has 377 records. **358 have direct clause links.** They include the 104 scene records and 254 additional records covering 89 clauses. The 917 direct links reach every clause. They include source checks, simulations, permission checks and partial results, so the seven gaps in the scene index still matter.

The other 19 records have no direct clause assignment. Twelve support adjacent controls. The other seven cover older source checks, settings, action order and a partial iPad keyboard observation. The archive keeps these under `otherRecords`. Their original outcomes remain in force.

I checked **725 file references** across the entire archive, including package records, screenshots, process cleanup and earlier source files. All matched their recorded hashes, with 678 distinct digests. The offline verifier checks 428 references against Git and uses the pinned metadata for the 297 that I checked against private files. The primary files for the 358 linked records account for 377 of the 725 references.

Four additional links in the clause lists provide context only. The records themselves do not list those clauses in their scope.

- The simulated OAuth refusal and uninstall check covers 107. It cannot establish provider cleanup for 108.
- The public-source preparation check covers 113. It stopped before the approvals needed for 114.
- The earlier Mac artwork recovery review provides context for 128 and 130. It cannot decide the final build or human review.

The archive preserves these under `contextOnly` so they cannot count as direct evidence.

### Adjacent Controls and Exclusions

The six controls cite 13 distinct records. The icon editor and draft checks share a record, and the signed glyph check also supports clauses 109 and 111. I matched all 12 closed descendants of the shortcut parent to the tracker. Its umbrella status remains open. The December 26 suite contains 28 additional passes for nickname search, visibility, icons, shortcuts, build storage and draft retention. These sit outside the 250 named catalog tests.

I also checked 13 image hashes and confirmed the eight disposable folders were absent for four earlier installed runs.

| Earlier revision | Evidence |
| --- | --- |
| `a4263317` | Nickname saved and found with fuzzysort, restored and cleared with Fuse.js |
| `4134a3b9` | Command order matched across restart |
| `8e5445c3` | The red `star.fill` icon survived restart and reset to the original |
| `f4fa8c3a` | Five captures of the build storage check across two starts. The later removal review covers source only. |

The [scope](coverage.json) preserves three independent limits.

1. **Reserved sign-in handlers.** At `dcbe23f5`, the [Mac package](../../../package.json) and [app registration calls](../../../src/main.ts) use `tocktutor` and `tockteam`. The suite also passed its Mac protocol audit. Providers requiring takeover of `raycast://` or `com.raycast://` remain incompatible.
2. **Unavailable services.** For clauses 123–125, cases 184, 223 and 233–235 cover registration refusal, build omissions and imports that resolve with unavailable services. The [seven unsupported methods](../../../src/user-raycast-unavailable-services.ts) match the earlier installed observations. The separate tool and provider check returned only the ordinary command and refused OAuth locally without an authorization or token call. These checks establish unsupported behavior.
3. **Platform and Store limits.** The [27 installation records](../2026-12-26-launcher-verification/results.json) cover 12 macOS, seven Windows and eight Linux checks. Broader Store compatibility and feature parity require separate evidence.

### Decisions Since December 23

Six changes affect 22 distinct clauses. `laterDecisions` links the applicable records for each clause. A decision applies only to the behavior it describes.

- [Action behaviors](../2026-12-24-launcher-actions/report.md) closed at `161efa41`. The report distinguishes packaged command execution from physical input.
- [Selected Text and Finder Selection](../2026-12-26-launcher-verification/selection-decisions.json) closed with owner approval. The isolated permission checks sent no Finder selection requests. The SDK selection runs used separate evidence.
- [Clipboard Paste](../2026-12-26-launcher-verification/clipboard-paste-live.json) closed after the signed Mac check at `3e7be110`. The first document retained its selection, the second received the expected text in one paste, and cleanup succeeded. This applies to the Paste and selection portions of clauses 41 and 78–81.
- The [Desktop shortcut check and Linear investigation](../2026-12-26-launcher-verification/decisions.json) closed under different conditions. Their parent records remain open. H16 accepts notification delivery with visible presentation waived. X01 closed inconclusively. Revocation remains unverified and the X02 provider restriction stays in force. H08 remains skipped by request.

### Shortcut Evidence Across Builds

I matched **203 distinct passing titles** from 35 command shortcut test files to the December 26 log. They include the five shortcut edits counted above. The [profile test](../../../tests/launcher-command-shortcut-persistence.test.ts#L34-L51) preserved the launcher preference through backup, restore and reopen.

- **H12, H14 and H15.** The [December 24 records](../2026-12-24-launcher-keyboard/report.md#mac-global-shortcuts) show conflict recovery and one result for one silent shortcut. Those two runs ended early, with exit code 1. The separate menu run exited normally. The original menu received the selection 19.29 seconds after the silent command succeeded. All three runs removed their temporary copies.
- **H13, H16 and H17.** The later checks used [separate signed builds](../2026-12-26-launcher-verification/results.json). The passphrase cleared on cancel and reload. The failure check recorded one physical Esc in the dialog and focus returned to search 113 ms later. [Notification history](../2026-12-26-launcher-verification/followup.json) established delivery for H16.

The six checks span five revisions. The 13 source files with `command-shortcut` in their paths matched across all five. Other files changed, including launcher feedback and the fallback warning in Main. The [menu benchmark](../2026-12-21-raycast-automatic-checks/report.md) measured a worst pause of 680.482 ms against the 735.324 ms baseline with simulated buttons. The three separate native runs peaked at 99.490 ms. These measurements describe the tested configurations.

### Storage, Cache, Preferences, Feedback and Environment

Clauses 59–77 account for 50 of the 250 passing titles. I matched 85 distinct citations across 39 files and all 15 [earlier records](archive.json). The following checks establish different parts of the behavior.

- **Saved data and feedback.** In four earlier installed scenarios I verified 18 screenshot files against their receipts. [Storage](../launcher-current-sdk-storage/report.md) preserved typed values and kept a second extension separate. An [existing command](../launcher-current-sdk-environment/report.md) retained its dark appearance while a fresh one picked up light. The [notification card](../launcher-current-sdk-toast/report.md) kept focus during an update. The [expiry test](../launcher-current-sdk-toast-expiry/report.md) held focus for over five seconds.
- **Confirmations.** [Dismiss](../2026-11-17-raycast-installed-confirmation-cancel/proof.json) and [Confirm](../2026-11-18-raycast-installed-confirmation-primary/proof.json) each returned twice in separate sessions with nonmodal windows. The November 25 test seeded saved choices in storage. Two launches preserved both answers, and resetting one command left its sibling unchanged. The test did not operate the checkbox.
- **December 19.** The [first run](../2026-12-19-raycast-automated-checks/report.md) and [retry](../2026-12-19-raycast-installed-retry/report.md) together passed all 24 Mac scenarios across 30 launches with cleanup. I checked the hashes and dimensions of the [87 signed Mac images](../2026-12-19-raycast-installed-retry/review.html) separately from the 58 browser images. The two builds matched on 208 outputs. By December 26, 22 source files had changed, including two of the 39 cited here. All 11 citations in those two files still matched with three lines of context on either side.

### Mac Permissions and Receivers

For clauses 41 and 78–81, `accessEvidence` in [coverage.json](coverage.json) separates ten results. I compared 22 relevant files against `3e7be110`. Five changed since the December 19 Finder tests, including the applications helper. The Finder selection header stayed identical. All 22 match across the six December 26–27 records.

- **Finder.** The [public SDK](../2026-12-19-raycast-finder-sdk/session.json) matched 24 and then four items in one session. Separate [timing checks](../2026-12-19-raycast-finder-budget/record.json) canceled a read and discarded a late reply at each size. A fresh read succeeded each time. The [grant](../2026-12-26-launcher-verification/finder-grant.json) and [denial](../2026-12-26-launcher-verification/finder-denial.json) tests measured permissions on relaunch with Finder requests disabled.
- **Live Paste.** The [test command](../../../scripts/raycast-owned-external-effects-scene.mjs) used `getSelectedText()` and `Action.Paste` with a fixed plain-text sample. I checked six captures at two sizes. Both ready labels share a screen, so the captures contain four distinct images. The receiving document confirms the insertion after the launcher hid.
- **Copy and Clear.** The [November 18 installation](../2026-11-18-raycast-installed-clipboard/proof.json) recorded eight successful requests in one session. The app reported the readbacks. Its [acceptance decision](../2026-11-18-raycast-clipboard-component-acceptance.md) left OS permission denial open under clause 81. Later [Accessibility refusals](../2026-12-26-launcher-verification/results.json) stopped Selected Text and Paste before a write. They do not establish how macOS handles a denied Copy or Clear request.
- **Simulated Paste.** The [dispatch check](../2026-12-26-launcher-verification/paste-dispatch.json) exercised 62 direct cases and 39 scenarios each through `Clipboard.paste` and `Action.Paste`. In ten scenarios per route the simulated clipboard changed before Paste stopped. The live result covers a single text insertion through `Action.Paste`. It leaves other formats and the direct API outside that result.

I traced the 21 [clause 81 records](archive.json) to 19 distinct reports. At two revisions the Finder and selection readiness checks shared a report. Of the 15 [signed command checks](observations.json), four attempted Copy. The [Kaomoji capture](../2026-12-24-launcher-desktop/packaged-bundled-kaomoji.png) shows the [test restriction](../../../src/main.ts#L3309-L3311) in C03. C05, C07 and C15 reported “Copy is unavailable for this owner” before [the write](../../../src/main.ts#L3131-L3134). The December 26 tests also covered a [simulated refusal and retry](../../../tests/user-raycast-clipboard-write-native.test.ts#L40-L50) and a [missing Desktop application](../../../src/user-raycast-clipboard-native.mm#L53-L68). None reached an OS refusal of the write.

### Closing the Launcher Window

For clause 58, the [immediate close](../launcher-current-owned-window-close-installed/report.md) refused another command’s request. An early options check timed out at **Back to Search**. I kept that failure separate from the [later installed check](../2026-11-18-raycast-window-close-component-acceptance.json) at `fa963e2b`. The default close preserved the query. The suspended close kept the draft and selection. The test set focus while hidden. It also logged a sender rejection outside the scene errors.

For all three successful closes, the app read the window as hidden once and recorded the caller continuing one millisecond later. None recorded a native hide event timestamp. These timings cannot establish when the window disappeared on screen. Three of the four cited files changed by `dcbe23f5`. All four cited lines and the three lines on either side still matched.

### Foreground App and Cancellation

The older scene index had no entry for 80 or 84. I found real foreground lookups in [December 21 A03](../2026-12-21-raycast-automatic-checks/report.md) and the [December 24 Action check](../2026-12-24-launcher-actions/checks.json).

In each run the original view retained Viewer A, the menu followed Viewer B and a new view captured B. A canceled lookup and an obsolete lookup were rejected, and both in-flight helpers exited. The next menu lookup returned B, then A when A regained focus. Each viewer matched both its application path and identifier. The four reviewed command manager, application reader, native helper and opener files were unchanged between the December 24 check and `dcbe23f5`.

These checks used the packaged SDK worker and native helper with a separate dispatcher. They establish that part of the public API behavior on a Mac. The [live Paste check](../2026-12-26-launcher-verification/clipboard-paste-live.json) separately establishes selection retention and one external insertion. Neither test exercises the entire foreground switching sequence through the installed launcher window.

### Sign-In and Cleanup

For clauses 105–108, I matched 12 named tests and nine additional checks to the December 26 log. The extra checks appear at lines 10230–10249, 10603, 10637–10642 and 11727. They include 18 simulated cleanup scenarios under one test. Of 19 cited files, 16 matched `53b6e224` byte for byte. The five citations in the three changed files still matched with three lines of context on each side.

- **Signed and installed evidence.** The signed worker sent one request to a local test server and reported an HTTP 307 warning. All 15 simulated warning cases kept private diagnostics out of the view. The installed check refused three credential operations. Uninstall removed the target file and preserved the sibling. The later byte comparison at `1bcea8cf` added no test runs.
- **Provider evidence.** The [September 30 read](../2026-09-30-linear-readonly-ready-now.md) returned four issue rows. The [October 1 response](../2026-10-01-linear-readonly-cleanup-status.md) recorded HTTP 401 on a separate attempt. Neither establishes the cause of the September warning or confirms revocation. The original provider restriction remains in effect.

The wider December 26 log contains 165 distinct passing titles across 21 OAuth test files. Thirteen belong to the 250 named tests. The [Desktop tests](../../../tests/user-raycast-oauth-host-main.test.ts#L23-L103) use a controlled sign-in and test how the app rejects a late callback after Disable. This evidence leaves actual provider revocation unverified.

### Image Sources, Masks and Appearance

Clauses 110 and 111 have **partial coverage**. The [artwork record](artwork.json) adds evidence missing from the earlier scene counts. I checked 38 distinct records attached to these clauses, including 29 outside the previous 104-record index. Thirty were recoverable from Git and eight from the private archive. The records cover different builds and types of evidence.

- **Source tests.** At `dcbe23f5`, 23 artwork tests passed in the main suite. Two titles also belong to the original 250. The separate [AppKit pixel test](../../../tests/user-raycast-menu-artwork-pixels-native.test.ts) passed at `1b2906be`. The only change from there to `dcbe23f5` was a different test file. The main suite skipped this optional AppKit run.
- **Renderer.** The [mask and fallback check](../2026-12-20-raycast-image-masks/report.md) used 14 input combinations in both appearances across ten views. Grid, List, their filters and empty states, Actions, Detail metadata, Dropdown and Tag Picker each had 28 final images. All 280 sequences finished visibly, with 868 center samples. The Finder responses in this run were simulated. The [December 22 comparison](../2026-12-22-launcher-renderers/report.md) preserved identical before and after hashes for 12 standard extension frames in six views.
- **Mac file icons.** The [file icon check](../2026-12-20-raycast-file-icons/report.md) obtained actual Mac document and folder icons, then rendered them offscreen. Natural, circle and rounded variants produced 60 screenshots across the same ten views. I counted 186 visible placements and excluded 12 covered by the open List Filter. The [route counts](artwork.json) keep the two experiments separate.
- **Three installed scenarios for A04 and A05.** The [December 21 checks](../2026-12-21-raycast-automatic-checks/report.md) at `9ea90fca` captured 37 images. Across Grid, List actions, Detail metadata and the form picker, eight in-place appearance changes retained the same command process. All 59 sampled pixels matched the corresponding fresh dark launch. The file icon scenario covered 20 placements, with fallback for the sibling command. Of the 13 source paths reviewed below, only the helper build script changed after this run.
- **Other installed and native evidence.** Earlier installations painted 20 owned Finder icon placements and retained a WebP fallback through a mounted dropdown appearance change. A separate signed test read back a menu item in Aqua and Dark Aqua with the app inactive. A nonmodal confirmation showed the two Finder icons and returned both expected responses. The [16 live menu captures](../2026-12-18-raycast-menu-icons/report.md) show icon sharing and reset for the two circle indicators. They establish the behavior of those indicators only.
- **Source changes.** Of 13 cited image and helper paths compared with `4f396b99`, 11 were unchanged. The other two gained helper signing and menu accessibility handling. I compared the native drawing code at lines 135–245 and the two earlier mask patch files byte for byte. They matched the tested revision.

The evidence covers specific inputs, placements and observed pixels. It leaves artwork tracking in an open native menu, full modal confirmation artwork and final human acceptance unverified. The source checks cannot establish what an open system menu displayed. No new installation or permission change was made.

### Acceptance Observations

The [observation ledger](observations.json) links all 72 [original questions](../2026-12-21-raycast-acceptance-review/review.json) to the December 23 result, later observation, owner decision, evidence type and measured revision. **67 have evidence within their stated scope.** The count rose from 59 to 65 after the December 24 keyboard checks, then to 67 with the signed H13 and H17 results. The separate Clipboard Paste decision closed a tracker item without adding another question.

| Evidence | Count | What the Records Establish |
| --- | ---: | --- |
| Keyboard and speech | 15 | Physical input and operator reports. The spoken menu label was “Mac Menu”. H17 recorded Esc in the dialog after focus left Cancel. |
| Automated Mac checks | 5 | Three live 64-item restores, two application checks and two installed artwork checks. |
| Controlled commands | 15 | Five sessions across four signed Mac test installations at `6a8fcf1d`. The other four installations tested separate features. |
| Hosted installations | 27 | 12 macOS, seven Windows and eight Linux checks at `a365f6bd`. |
| Review evidence | 5 | R01–R05 cover separate source, build, Desktop, notice and inventory records. No single release revision was approved. |

Five outcomes remain distinct. H08 stays skipped. macOS recorded **Command Could Not Run** in notification history and suppressed the popup during screen sharing. The owner waived the visual check for H16. X01 closed as inconclusive, X02 retains the Linear restriction and R06 withholds approval. None of these decisions requires repeating a keyboard check.

### Command Matrix

Clauses 126 and 127 have evidence for the [December 24 build](../2026-12-24-launcher-desktop/report.md). In [observations.json](observations.json), C01–C15 record startup, rendering, action and effect separately. I checked the three bundled commands and all 12 selected commands from the nine [admitted builds](../2026-10-29-raycast-reviewed-builds.json). The set excludes Linear.

- **Seven views.** I checked 16 [captures](../2026-12-24-launcher-desktop/review.html) against the recorded text and file digests. Bundled Translate (C02) restored French and returned two rows for the fixed sample using `5445d02e`. The reviewed C05 and C11 used `2181b951`. Reload in C06 refreshed the sample list.
- **Eight other commands.** Two produced menu data, three ran without a view and three stopped at credential lookup before becoming ready. I matched 12 refused requests to their replies. The results cover the intended guard behavior. External services and user data stayed outside the test.

The three bundled archives and their three worker files still match the December 26 installation. Seven of 150 installed files changed, including the launcher and main process. The measured command outcomes remain tied to December 24.

### Source Checks for Clause 128

**December 27.** At `1594c80c`, three of the 1,109 test files had changed since `dcbe23f5`. The 250 named tests use other files. The new suite passed all five new regressions. The separate runs also verified the 1,085 pinned sample files, the two bundled extension checks and seven Mac checks. These included 17 offscreen artwork comparisons, an applications helper verified for both architectures and a connection that remained active for at least 305 seconds. The [receipt](followup.json) records the source changes, test results and package contents.

**December 26.** I compared the December 26 test manifest with Git at `dcbe23f5` and with the checkout at that time. All **1,109 test files** matched, including 1,091 TypeScript and 18 JavaScript files. Preparation, build, type checking, preflight and the main suite exited successfully. The two temporary source and test folders were removed. The saved [CI result](https://github.com/taowang1993/tockteam/actions/runs/51863240119/attempts/2) records six successful jobs on the second attempt.

The 48 skipped tests in the main suite have four distinct outcomes.

| Count | Evidence | Revision |
| ---: | --- | --- |
| 27 | Passed in separate focused runs | `dcbe23f5` |
| 8 | Passed in the hosted Linux job | `dcbe23f5` |
| 10 | Seven offscreen checks, one source comparison and two bundled extension checks passed earlier | `1b2906be` |
| 3 | Model cancellation, interactive translation and speech playback need opt-in services and remain unrun | `dcbe23f5` |

Only [one menu test](../../../tests/user-raycast-menu-refresh-owner.test.ts) changed between those revisions. It owns none of the 48 skips. I kept the ten earlier results separate. The local and hosted results support source verification. The coordinated build and staging decision remains open.

The [consumer tests](../../../tests/search-index-consumer.test.ts#L78-L117) passed two interruption controls using sample credentials. The skipped test interrupts cleanup after two real model calls. The [offline translation test](../../../tests/trusted-raycast-native-effects.test.ts#L519-L548) blocked network requests and used sample responses. The [speech check](../../../tests/trusted-raycast-focus-proof-client.test.ts#L51-L55) verified the test script rejects missing playback. [Live translation and owner revocation](../../../tests/trusted-raycast-manager.test.ts#L119-L166) and [repeated playback with cleanup](../../../tests/trusted-raycast-native-effects.test.ts#L467-L517) remain unverified in that run.

### Build and Staging Evidence for Clause 128

The [build inventory](builds.json) records 208 output hashes in their original order. Applying the `sourceSuite` or `alternateLayout` changes reconstructs the other two inventories. The verifier checks the source and package manifests against the recorded digests, then uses the [package rules](../../../package.json) to reproduce the [150 directly inspected files](../2026-12-26-launcher-verification/followup.json).

**The source and package builds at `dcbe23f5` differ on 21 paths.**

- **Four** appear among the 150 files read back from the installation. I rebuilt three entry points in memory with esbuild 0.25.12. The input contents matched. Removing the relative dependency prefix made `launcher.js`, `launcher.js.map`, `main.js` and `user-raycast/child.mjs` match byte for byte.
- **Fifteen** appear among the 35 additional outputs I traced into the [staged runtime](../../../scripts/stage-dsh.mjs). The earlier stage manifests establish their destinations. I have no separate installed readback for these 15.
- **Two** are source maps outside both sets, `main.js.map` and `plugins/trusted-raycast/renderer.js.map`.

Of the 208 paths, 187 matched in all three builds. Nine matched in both package layouts but differed in the source suite. The remaining 12 had three distinct hashes each. These six client scripts and their maps are already counted among the 21 differences above.

In the retained comparison of the source suite with the alternate layout, the 11 JavaScript files matched after removing relative path prefixes in comments and module names. The ten source maps had identical embedded source contents. Only `main.js.map` needed generated column adjustments, across 25 lines. Comparing the two package layouts instead showed 18 additional copies of source entries across four of the six client maps. These observations describe the build outputs. The installed readback still covers the four changed files identified above.

At `a365f6bd`, each Mac layout had two full stages and two quick refreshes. All four manifests matched within each layout, with 256,499 entries in the package layout and 260,296 in the alternate layout. Changing the shared UI dependency location at `dcbe23f5` reproduced the alternate layout’s 12 differing client files and maps. Restoring it reproduced all 208 original outputs.

The [hosted Linux job](https://github.com/taowang1993/tockteam/actions/runs/51863240119/job/160361122891) built and staged `dcbe23f5`. The later Mac Desktop check at `62b7f3b3` used quick staging. Its 208 outputs matched the local installation and the [December 27 Paste build](../2026-12-26-launcher-verification/clipboard-paste-live.json). The installed app and the Paste build also shared the same `app.asar` hash. These comparisons preserve the original revisions of the full stages.

The [build inventory](builds.json) lets a reviewer reproduce the three sets of hashes. The detailed comparisons use the following private records.

| Comparison | SHA-256 of Retained Evidence |
| --- | --- |
| In-memory esbuild log for the four installed files | `0f78a1fc8c821c39242c7a8b81d10c62e65a84011312a2590798e52d0124c5d7` |
| Relative paths and source map columns | `8c2a97352eced5ac57b35bb9ad6267c214b4f89b6c110a28cf2dddebed6d53b5` |
| Shared UI dependency locations and repeated source entries | `2c22dfaec3c04e1babb15cc33130c3a175c4ac2d48815adf2d8b4895139f2f51` |

### Desktop Evidence for Clause 129

At `1594c80c`, the Apple silicon Desktop package passed `codesign --verify --deep --strict` with an ad hoc signature. The inspector verified 66 launcher assets. The root license, third-party notices and all three unpacked extension archives matched the source package. I separately verified the runtime copy of the notices. The app remained closed, and teardown removed the package and temporary build directories. This checks the files on disk. The earlier runs below cover behavior.

At `62b7f3b3`, the [Desktop smoke test](../../../scripts/launcher-electron-smoke.mjs) reported 35 areas of behavior. The separate 43 checkpoints measured focus across three launches. None showed a focused test window. All three launches exited normally. The guard intercepted six clipboard writes and reported zero Finder attempts. I reviewed the saved **Choose a Workspace** image. It shows TockCoder startup only. The launcher checks use the event records.

The [installed Mac run](../2026-12-26-launcher-verification/followup.json) used a disposable, ad hoc signed copy on Apple silicon. **Base64 Conversion Tool** opened and closed. Launching again toggled the window and left one app process. Reinstall preserved the 0.6 search setting. A deliberate validation failure restored the prior archive. The [installed report checker](../../../scripts/check-installed-report.mjs) passed for that revision. Both process inventories ended with zero leftovers, and the test folders were removed.

### Hosted Installations for Clause 129

I matched the three [installation reports](../../../scripts/ueli/evidence/) to their extracted files, the saved [workflow results](https://github.com/taowang1993/tockteam/actions/runs/51842762906) and the six files imported at `b9c44d99`. The workflow tested `a365f6bd` in three jobs. I compared ZIP hashes using saved download receipts. Only the extracted reports were available for a fresh byte comparison. The offline catalog check validated **all 27 records** against the reviewed checkout.

- **macOS arm64** used an ad hoc signature. Launch Services delivered the toggle to one running app.
- **Windows x64** used a portable archive. Control Panel was unavailable. The test observed the confirmation requirement without requesting elevation.
- **Linux x64** tested both a Debian package and an AppImage. Only the Debian installation tested reinstall and rollback. The test reinstalled the [previous package](https://github.com/taowang1993/tockteam/actions/runs/51794059683) after a deliberate failure. The prior and recovered copies matched on their `app.asar` hash, architecture, version and setting.

All three reports recorded process shutdown and removal of their temporary installations. The [workflow](../../../.github/workflows/tocklauncher-installed.yml) kept Windows and Linux staging folders for artifact collection. The Mac removed its staging folder. The Windows and Linux reports exclude trusted Raycast command execution.

### Notices and Attribution for Clause 130

I checked two sets of files separately.

- **51 installed files.** The [Mac installation record](../2026-12-26-launcher-verification/followup.json) covers the two root files, 47 runtime notices, a dependency inventory and the [image inventory](../../../assets/raycast/builtin-image-provenance.json). I matched 46 licenses to their locked packages and reproduced the labeled supplement for `@nodable/entities` 2.1.1. The [image generator](../../../scripts/user-raycast-icon-build.mjs) reproduced the saved images and inventory in memory. The 477 SDK names refer to 458 images, including 315 Lucide derivatives and 143 recorded as original shapes.
- **52 notice entries inside three archives.** I verified 877 checksums and 74 source checks across the bundled commands without running them. The three archive hashes match the [descriptors](../../../src/trusted-raycast-descriptors.ts) and [Desktop notices](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands). All three command names match the [launcher reference](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features). The Kaomoji archive labels the supplement for `asciilib`. The Can I Use attribution matches its data version and revision.

**Google Translate.** The 35 notices inside this archive cover 33 runtime dependencies. The [earlier audit](../2026-12-22-launcher-package/report.md) verified 651 dependency files. Three source files in `source/vendor/@iamtraction-translate` also carry MIT headers. All four files in that directory matched the pinned Raycast snapshot.

At `2114fbdb`, the [Desktop notices](../../../THIRD_PARTY_NOTICES.md#google-translate) now include the [Raycast](https://github.com/raycast/extensions/blob/1063bfaa34be81528c4e397c91b57c42ec370d79/LICENSE) and [TRACTION](https://github.com/iamtraction/google-translate/blob/217407f982f0e2422612b7b3e71cb46e483af153/LICENSE) copyright lines and shared MIT terms. The [regression test](../../../tests/trusted-raycast-package-contract.test.ts) checks both texts against their recorded hashes. The TRACTION link identifies the license text. The extension snapshot leaves the adapted source revision unspecified. The packaged notice file matched the source (SHA-256 `f41e0f687f470eec2a3537ba1883a9f0f19429b3eae3db512d2cae494c0ab1ea`). Installed copies and human acceptance remain open.

## Release Requirements

The [six release questions](../2026-12-21-raycast-acceptance-review/review.json) distinguish the work already checked from the final decision. The [observation ledger](observations.json) preserves the evidence and revision for each answer.

| Question | Evidence and Limit |
| --- | --- |
| R01 · Source | The [local Mac suite and type checks](#source-checks-for-clause-128) passed at `1594c80c`. Three optional service tests remain unrun. |
| R02 · Build | The [build inventories](#build-and-staging-evidence-for-clause-128) reproduce the comparison across layouts. The repeated full Mac stages used `a365f6bd`. |
| R03 · Desktop | The [Desktop and installed checks](#desktop-evidence-for-clause-129) at `62b7f3b3` recorded shutdown and cleanup. |
| R04 · Notices | The [installed files](#notices-and-attribution-for-clause-130) were verified at `62b7f3b3`. I verified the revised credits in the source package and signed Mac app at `1594c80c`. Installation and licensing review remain open. |
| R05 · Inventory | The [clause inventory](#clause-and-tracker-inventory) accounts for all 37 groups and keeps the three exclusions. A04 and A05 cover the measured artwork scenarios. |
| R06 · Decision | Approval is withheld. Final acceptance must address source, installation, human review and cleanup for the measured scope. |

All 37 direct children of the release task are closed. Coverage and final review have no open children. The remaining acceptance requirements belong to the tasks themselves.

The [window closure decision](../2026-11-18-raycast-window-close-component-acceptance.json) moved the final keyboard, accessibility and human checks to release. Its revised release criteria match the starting text of the [Copy and Clear decision](../2026-11-18-raycast-clipboard-component-acceptance.json). That decision’s revised criteria match the tracker exactly. Clause 81 still lacks a real OS denial of Copy or Clear. The later approvals for Selected Text, Finder Selection and Clipboard Paste cover their respective actions.

The sign-in task permits an explicit limit on the compatibility claim. The Linear restriction is still in place. The separate shortcut parent (`.10.4`) has seven closed direct children and does not appear among the four direct release prerequisites.

## Confirmed Findings

**Four confirmed findings. All four corrections passed local verification.**

1. **Medium · Runtime files omitted from the build comparison.** The earlier [build section](#build-and-staging-evidence-for-clause-128) treated all 17 differences outside the direct installation check as absent from the package. This understated the scope of the build differences. I traced 15 of them to runtime staging and verified the corrected split in [builds.json](builds.json).
2. **Medium · The standalone checker accepted incorrect reinstall values.** A change from 0.6 to 0.5 passed on all three platforms, which could hide lost settings. All three original reports restored 0.6. The [live test](../../../scripts/launcher-installed-smoke.mjs#L622-L640) and [December 26 verifier](../2026-12-26-launcher-verification/verify.py#L88-L96) already checked the saved value. At `773cea42`, [`inspectSettings`](../../../scripts/check-installed-report.mjs#L78-L86) also requires numeric 0.6. The [three regression tests](../../../tests/launcher-installed.test.ts#L873-L890) failed before the fix and passed afterward. They cover an incorrect number, a numeric string, null and a missing value.
3. **Medium · The package check missed a removed credit.** The [previous checks](../../../scripts/launcher-packaged-smoke.mjs#L1020-L1025) covered only four sets of launcher notices. A test package passed after I removed the TRACTION credit, so the installer could report that notices were verified when a credit was missing. At `1594c80c`, the [inspector](../../../scripts/launcher-packaged-smoke.mjs#L1137-L1139) also compares the entire notice file with the source. The [regression](../../../tests/launcher-packaged-brand.test.ts#L141-L151) failed before the fix and passed afterward. The signed package passed the same inspection.
4. **Low · Duplicate decision links.** The initial [coverage ledger](coverage.json) counted the same Linear closure twice in each of clauses 105, 106 and 108 because the original catalog also listed the owner as a related issue. I preserved the original ownership fields and verified 28 distinct links across 22 clauses. The number of closed items stayed the same.

## Verification

Run `python3 -IB .beads/reports/2026-12-27-launcher-coverage/verify.py` from the repository root with local history available. It checks the saved evidence and its relationships. It cannot recreate the private logs, rerun CI or grant release approval.

### Local Build and Regression Tests

The focused checks reproduced each failure before its fix. The wider runs below include those same cases. Use Node 24.20.0 with the locked dependencies in a disposable export of `1594c80c`. Set `$tmp` to a private temporary directory outside the export.

```sh
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node --test --test-name-pattern='installed report must retain' tests/launcher-installed.test.ts
node --test --test-name-pattern='Google Translate ships' tests/trusted-raycast-package-contract.test.ts
node --test --test-name-pattern='missing Google Translate credit' tests/launcher-packaged-brand.test.ts
node --test --test-concurrency=2 tests/launcher-installed.test.ts tests/trusted-raycast-package-contract.test.ts tests/trusted-raycast-build.test.ts tests/desktop-package-notices.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
node node_modules/pnpm/bin/pnpm.mjs pack --pack-destination "$tmp/pack"
node --test --test-concurrency=2 tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts tests/launcher-packaged-brand.test.ts tests/launcher-packaged.test.ts
node scripts/ueli/check-package-feasibility.mjs
```

The main suite used `node scripts/ci-root-tests.mjs` in a clean export with the pinned dependencies, local Git metadata and disposable test directories. The package check used the repository’s private Mac directory target and static inspection. The [receipt](followup.json) gives SHA-256 digests for the two file inventories using compact JSON with sorted keys. For each run, the named result line numbers follow the order of [cases.json](cases.json) filtered by that run.

Run `node scripts/ueli/installed-evidence.mjs --release` in the repository with Git history to check whether the hosted results still apply. This command exited with status 1 at `1594c80c` because the three files listed [above](#december-27-follow-up) changed.
