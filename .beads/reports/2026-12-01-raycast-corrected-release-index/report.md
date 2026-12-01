# TockLauncher Release Evidence

The corrected macOS arm64 candidate `d9fd4fd5` passed 7,674 source cases. Eleven skipped and three test files stayed held. All 250 cited cases passed, and the audit checked 629 source links across 217 files. Two builds matched 208 outputs. The ad hoc package matched all 3,896 archive entries and 51 notice paths. [Source, Build and Signed Package](../2026-12-01-raycast-corrected-artwork-release/report.md)

The exact archive passed all 15 controlled installed scenarios across four isolated installations, plus a separate installed Tag Picker check. Six app visits quit normally. All 1,058 observed processes retired, both default link handlers matched, and the verification copy and five temporary profiles were removed. [Installed Proof](../2026-12-01-raycast-corrected-installed-verification/proof.json)

The Tag Picker progressed from Light to Dark and back to Light. The automatic artwork followed the theme. The explicit artwork, selected tags and focus persisted. This corrects the order given in the earlier summary. [Appearance Observations](../2026-12-01-raycast-corrected-installed-verification/evidence/artwork-result.json) · [Dark Capture](../2026-12-01-raycast-corrected-installed-verification/evidence/dark-asset-dark.png)

## Controlled Command Results

| Command | Boot | Render | Action | Effect |
| --- | --- | --- | --- | --- |
| Bundled Google Translate | Cold start and reopen | Translation view and saved language set | Save French as a language set | The French set persisted after restart |
| Kaomoji Search | Cold start and restart check | Upside Down Lenny result | Search, request Copy and disable the command | The test refused clipboard Copy and the disabled setting persisted |
| Can I Use | Cold start and reopen | All 14 Node.textContent detail rows | Request Open in Browser, go Back, change preferences and reopen | The test refused browser launch and retained query and preferences |
| Chrome Search Tabs | Worker started and retired | Fixture Tab | Open from search | The tab fixture returned its rows and refused Fetch |
| Google Translate | Worker started and retired | 你好 | Open from search | Four requests received the translation fixture’s responses |
| Kill Process | Worker started and retired | FixtureProcess | Open from search | The test used a fixture process list |
| VS Code Search Recent Projects | Worker started and retired | Fixture Project and “Application lookup is no longer current” | Open from search | The fixture supplied the project with the application lookup unavailable |
| Chrome New Window | Worker reached the window request | No-view command | Request window closure | The test refused window closure and HUD |
| Pick Color | Worker reached the window request | No-view command | Request window closure before color sampling | The test refused window closure |
| Instant Translate and Copy | Worker reached the selection request | No-view command | Request selected text and HUD | The test refused both requests |
| Slack Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Notion Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Spotify Now Playing | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Homebrew Services | Worker ran the menu command | Controlled Homebrew Services menu | Select Start for the fixture service | The fixture handled Start and the test refused HUD |
| Color Picker Menu | Worker ran the menu command | Saved color and disabled picker | Select the saved color and request Copy | The test refused clipboard Copy |

Each row has an exact result selector, build identity and scope limit in the [Command Evidence](command-outcomes.json).

## Remaining Acceptance

Slack, Notion and Spotify reached the expected OAuth credential refusal. Their account-backed behavior requires a separately authorized live session. Linear was outside this installed matrix. Its earlier reviewed build had 301 files and 43,049,428 bytes against limits of 128 files and 16,777,216 bytes. A smaller reviewed build must pass admission before its installed command can be tested. [Linear Capacity Record](../2026-10-29-raycast-linear-capacity.json)

The recorded iPad timed selection and spoken VoiceOver acceptance carry forward. The prepared physical focus, preference and fallback, and system link checks retain their original build references. Native desktop, provider, physical keyboard and normal release signing acceptance remain open. The measured scope remains 37 Tinycast groups, 131 clauses, three exclusions and six adjacent controls. [Compatibility Ledger](../launcher-current-clause-reconciliation/current-clause-reconciliation.json)
