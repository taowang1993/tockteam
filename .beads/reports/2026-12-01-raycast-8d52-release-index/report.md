# TockLauncher Release Evidence

Candidate 8d526576 passed 7,675 source cases, with 11 skips and three held test files. The reconciled total includes the missing-scratch and checkout-dependent reruns. Two builds matched across 208 files. The citation audit verified 629 links and 510 source anchors, and all 250 cited cases matched their passing test output. [Source and Build Proof](../2026-12-01-raycast-selected-text-current-source/proof.json) · [Citation Coordinates](../2026-12-01-raycast-current-selected-text-installed/evidence/citation-coordinates.json)

The ad hoc signed macOS arm64 package verified 3,896 archive files and preserved all 51 notice payloads. All 15 controlled scenarios met their expected outcomes across four inactive installations. Five app sessions quit normally, all 853 observed processes retired, all four profiles and the disposable app were removed, and both default link handlers matched. The Visual Studio Code fixture retained its application lookup warning. [Package and Installed Proof](../2026-12-01-raycast-current-selected-text-installed/proof.json)

## Controlled Command Results

| Command | Boot | Render | Action | Effect |
| --- | --- | --- | --- | --- |
| Bundled Google Translate | Cold command entry and warm reopen. The app restarted for a persistence check. | Translation view with the saved Auto-Detect → French language set. The empty query showed No Results. | Save Auto-Detect → French as a language set. | The saved language set persisted after app restart. |
| Kaomoji Search | Cold command entry and warm reopen. The app restarted after the command was disabled. | The Upside Down Lenny query showed one selected result. | Search, request Copy, and disable the command. | The test profile refused clipboard Copy. The disabled state persisted after restart with setup visible. |
| Can I Use | Cold detail launch and warm reopen. Restart checks covered query and preference persistence. | The Node.textContent result listed 14 of 14 browsers with detail actions visible. | Request Open in Browser, go Back, and change preferences. | The test profile refused browser opening. Back preserved the query and preferences persisted. |
| Search Tabs | The installed view opened from search and emitted a worker receipt. | Fixture Tab | Open Search Tabs from search and exercise Fetch. | Fixture tab rows returned. The attempted network Fetch was refused. |
| Translate | The installed view opened from search and emitted a worker receipt. | 你好 | Open Translate from search with the controlled query. | Four controlled translation requests were allowed and returned the fixture translation. |
| Kill Process | The installed view opened from search and emitted a worker receipt. | FixtureProcess | Open Kill Process from search. | The controlled process fixture supplied the listing. The recorded process call was ps. |
| Search Recent Projects | The installed view opened from search and emitted a worker receipt. | Fixture Project. | Open Search Recent Projects from search. | The Visual Studio Code fixture retained its known application lookup warning. |
| Create New Window | The command worker reached Ready. | No view rendered. The test profile had no window owner. | Request window closure and HUD presentation. | Window closing was refused because the window was unavailable or no longer current. HUD presentation was refused for this owner. |
| Pick Color | The command worker reached Ready. | No view rendered. | Request window closure before color sampling. | Window closing was refused because the window was unavailable or no longer current. Color sampling was not reached. |
| Instant Translate Copy | The command worker reached Ready. | No view rendered. | Request selected text and HUD presentation. | Selection access was refused because it was unavailable for this owner. HUD presentation was refused for this owner. |
| Open Channel | The command reached OAuth credential lookup before rendering a view. | Credential refusal before Ready. | Request OAuth credentials. | OAuth credentials are unavailable. |
| Search Notion | The command reached OAuth credential lookup before rendering a view. | Credential refusal before Ready. | Request OAuth credentials. | OAuth credentials are unavailable. |
| Menu Bar Player | The command reached OAuth credential lookup before rendering a view. | Credential refusal before Ready. | Request OAuth credentials. | OAuth credentials are unavailable. |
| Services Menu Bar | The command worker reached Ready and published the Services menu. | Homebrew Services menu with fixture-service. | Select Start for fixture-service. | The fixture handled Start and refreshed its listing. HUD confirmation was refused for this owner. |
| Menu Bar Color Picker | The menu-bar worker reached Ready with a saved color and a disabled picker. | Saved favorite #3B82F6 with the picker disabled. | Select the saved color and request Copy. | Copy was refused because it is unavailable for this owner. |

The command records link the bundled worker hashes or reviewed build digests and the exact outcomes. Seven bundled and view cases have screenshots. The guards and menu cases have result and cleanup records. The signed d9fd4fd5 Tag Picker artwork observation retains its original revision. [Command Evidence](command-outcomes.json) · [Earlier Artwork Observation](../2026-12-01-raycast-corrected-installed-verification/evidence/artwork-result.json)

## Open Release Requirements

Slack, Notion and Spotify reached their expected credential refusals. The historical Linear matrix package exceeded the admitted file-count and size limits. Live provider behavior and Linear’s original cleanup result remain open. [Linear Capacity Record](../2026-10-29-raycast-linear-capacity.json)

The earlier Timed Date result and accepted iPad VoiceOver result carry forward. Physical input and focus, native menu behavior, accessibility, Finder and Reveal, selected-text reads and Paste, and actual command-link delivery remain open. [Timed Date Result](../2026-11-30-raycast-timed-ipad-result/report.md) · [Finder and Command Links](../2026-12-01-raycast-current-finder-and-command-link-readiness/report.md) · [Selection and Paste](../2026-12-01-raycast-current-selection-paste-readiness/report.md)

The tag workflow and Mac packager disable signing identity discovery. The Mac build sets the signing identity to null. Production signing and final release acceptance remain open. The compatibility ledger covers 37 Tinycast groups, 131 clauses, three exclusions and six adjacent controls. [Release Workflow](../../../.github/workflows/release.yml) · [Mac Packager](../../../scripts/build-mac.mjs) · [Compatibility Ledger](../launcher-current-clause-reconciliation/current-clause-reconciliation.json)
