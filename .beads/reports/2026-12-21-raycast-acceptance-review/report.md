# TockLauncher Acceptance Review

December 21, 2026 · Reviewed `278900c3` · `tockteam-qwzg`

**Closed two of the [original 13 items](../2026-12-20-raycast-acceptance/report.md). Eleven remain, ten in progress and one blocked.** Selected text, Finder selection and paste all passed their live Mac checks. Their written requirements keep all three open through final acceptance.

**11 checks involve the operator in the next three Mac tests.** Another six belong to one controlled shortcut test that is waiting for its display tool. No repeat of the Finder selections, paste, date navigation, preference labels or note submission is needed.

## How the Count Works

**70 checks and reviews remain** across 22 targeted checks and 48 release checks. Two provider dependencies are tracked separately. Together these make 72 outstanding entries.

The tracker groups work by feature. For planning, I counted each distinct observable result, external dependency, command case, required platform record or final review once. A single test session can supply several results. These counts describe the remaining evidence and include older passes that need refreshing for release.

| Work | Count | Who Is Needed |
| --- | ---: | --- |
| Search, menu actions and notifications | 11 | Operator for physical keys or speech |
| Controlled Mac shortcuts | 6 | Operator once the required display tool is available |
| App behavior and appearance | 5 | Agent with prepared, isolated targets |
| **Targeted subtotal** | **22** | |
| Controlled command cases | 15 | Automated batches |
| Platform installation records | 27 | Mac, Windows and Linux test environments |
| Coordinated final checks | 6 | Build, verification and review |
| **Release subtotal** | **48** | |
| **Checks and reviews** | **70** | **17 involve the operator. The agent and release automation can cover 53.** |
| Linear and provider dependencies | 2 | Original records and possibly separate sign-in approval |
| **Total entries** | **72** | Includes both dependencies |

The [inventory](review.json) names every result, links it to an original item and identifies each historical command digest and platform row. The total is a planning breakdown. The tracker has no fixed count of individual tests.

## All 13 Decisions

IDs below follow `tockteam-qwzg`. I checked the statuses again after closing the two items. Both close reasons are in the inventory.

| Item | Decision | Basis |
| --- | --- | --- |
| `.8.2` · SDK data, preferences, feedback and environment | **Closed** | All 27 children closed. The [compatibility ledger](../2026-12-18-raycast-overnight/ledger.json) names 50 distinct tests for clauses 59–77. [Signed app results](../2026-12-19-raycast-installed-retry/report.md) cover isolation, restart, preferences and feedback. Both notification actions ran once. The physical notification checks belong to `.7`. |
| `.8.3.6` · Typed dates | **Closed** | All seven children closed. [Native picker and Escape](../2026-12-19-raycast-automated-checks/report.md), [419 time zones](../2026-12-19-raycast-calendar-zones/report.md) and [spoken date navigation](../2026-12-20-raycast-keyboard-voiceover/report.md) passed. Focus returned to **Form Date** without changing or submitting the date. |
| `.8.13.9` · Main launcher search | In progress | H01–02. Physical Down Arrow, Tab and Return delivered the separate note once. The operator heard speech. Exact keyboard-selected wording and ordinary search composition are separate observations. |
| `.8.14.2` · Mac menus | In progress | H03–07 and A01. [Four pointer actions](../2026-12-19-raycast-mac-menu-actions/report.md) and [17 offscreen key combinations](../2026-12-21-raycast-mac-menu-actions/report.md) passed. The latest menu names and action matching need live confirmation. |
| `.10.4.5` · Command shortcuts | In progress | H12–17 and shared A01. [Earlier physical results](../2026-12-19-raycast-mac-shortcuts/report.md) remain valid for those builds. The controlled run requires the designated extended-display tool. |
| `.8.9` · File and application actions | In progress | A02–03 and shared release verification. [Five signed file opens](../2026-12-20-raycast-file-actions/report.md) reached the test viewer. Default app routing and the foreground app comparison still need evidence. |
| `.8.33` · Selected text | In progress | [Native read passed and preserved the selection](../2026-12-20-raycast-installed-access-retry/report.md). The issue requires acceptance of the full parent goal. Shared R06. |
| `.8.34` · Finder selection | In progress | [24 files followed by four](../2026-12-19-raycast-finder-sdk/report.md), [cancellation](../2026-12-19-raycast-finder-cancellation/report.md) and [delayed replies](../2026-12-19-raycast-finder-budget/report.md) verified. Shared R06. |
| `.8.35` · Paste | In progress | [One exact insertion](../2026-12-20-raycast-installed-access-retry/report.md) into a separate empty receiver and [zero attempts on permission refusal](../2026-12-20-raycast-mac-paste/report.md). Shared R06. |
| `.8.4` · Coverage and ownership | In progress | A04–05 and R05. [Two artwork clauses](../2026-12-19-raycast-reconciliation/report.md) remain partial. [Mask checks](../2026-12-20-raycast-image-masks/report.md) and [file icon captures](../2026-12-20-raycast-file-icons/report.md) provide offscreen evidence. |
| `.8.5` · Final compatibility review | In progress | R06 depends on the other results and their cleanup records. |
| `.7` · Installed release evidence | In progress | H08–11, X02, R01–04 and both release batches. The [workflow tests](../2026-12-20-raycast-regression/report.md) passed. Earlier installation records require a coordinated refresh. |
| `.6.6` · Linear cleanup warning | **Blocked** | X01. The [offline investigation](../2026-12-18-raycast-overnight/report.md) distinguished failure modes. The original September 30 response and exit details are missing. A new login cannot establish the cause. |

The eight original parent items stay outside this comparison. With the last date item closed, a fresh search for issues with no open children now includes the pre-existing Forms parent `.8.3`. It would return 12. Keeping yesterday’s IDs fixed shows 11 of 13 remaining. The tracker contains 19 open entries including the eight parents.

## What Needs Physical Input

The agent can collect screenshots, timing, command counts and focus evidence. The operator supplies physical input and confirms actual speech. These are goals for prepared tests. No action is needed during this review.

| Test | Checks | Operator’s Part |
| --- | ---: | --- |
| Launcher Search · H01–02 | 2 | Compose and convert Japanese in the main search field. Confirm the exact VoiceOver label after ↓ selects **Packaged Fallback View**. The earlier Japanese **Search Actions** result covers a different field. |
| Mac Menu Actions · H03–07 | 5 | In the rebuilt test app, try ⌘K **Standard Action**, ⌥⌘K **Option Action**, ⌃⇧J **Another Action** and ⌃⌘M **Nested Action**. Listen to the refreshed menu and submenu names. |
| Session Toast · H08–11 | 4 | Listen for the announcement. Use the keyboard for **Record Primary**, **Record Secondary** and **Dismiss**. The agent checks focus after dismissal. |
| Mac Command Shortcuts · H12–17 | 6 | Wait for the required display tool. One controlled run covers registration conflicts, passphrase clearing, silent command counts, menu ownership, the failure banner and keyboard focus after the warning. |

X02 may need separate sign-in and consent if a provider check is chosen. The historical investigation remains offline. No account request was made.

## What the Agent Can Verify

- **A01** measures live 64-item restoration against the earlier 735.324 ms observation. The [99.8 ms median longest callback gap](../2026-12-18-raycast-menu-live/report.md) measures scheduling and cannot settle restore time.
- **A02–03** cover opening a sample file through its default application and comparing a command’s original foreground app with the current app used by a menu, including cancellation.
- **A04–05** cover installed image sources and fallbacks, then masks, tint and theme changes across the affected views.
- **C01–15** repeat three bundled and twelve reviewed command cases from `7c220d4c`. The two versions of Google Translate have different digests. Each case includes startup, rendering, action and effect or a documented refusal.
- **I01–27** refresh the [installation catalog](../../../scripts/ueli/installed-evidence-catalog.json) on one release revision. All 12 macOS, seven Windows and eight Linux rows passed on `a6326d27`. The installed smoke test counts here once.
- **R01–06** cover the full source tests and type checks, reproducible build and staging, owned Desktop verification and cleanup, licensing and reference documentation, reconciliation of 37 groups and 131 clauses with three exclusions, and the final compatibility decision.

## Review Verification

I checked tracker readbacks, the 34 closed children, the signed Mac reports and the underlying evidence. The 39 cited SDK files and eight cited date files matched the reviewed source across the three compared builds. The [24 installed Mac scenarios](../2026-12-19-raycast-installed-retry/review.html) remain credited. Nine report verifiers and three Finder replays passed. All 27 installation report hashes matched the catalog. No new app instance, permission change, release or live test was part of this review.
