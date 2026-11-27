# Current TockLauncher Compatibility Checks on macOS

All 15 controlled command scenarios met their expected outcomes on the `6c2a1de1` application code. The four disposable installations ran three bundled extensions and 12 reviewed commands from nine approved builds. Both default link handlers matched at the recorded checks before, during, and after the app sessions. The five app sessions quit normally, the supervisors retired all 851 observed process identities, and cleanup removed the four installation copies and profiles. [Run Receipts](evidence/verified-matrix.json)

The verification bundle had a separate application identifier and omitted the two URL scheme declarations. It kept the signed release’s ASAR bytes and executable payload. Its outer property list and embedded signature were the only file differences across 293,015 bundle entries. The bundle passed deep, strict signature verification and was removed after testing. The first comparison expected the resource seal file to change too. A readback of the already-signed copy verified that the resource seal stayed identical. [Bundle Comparison](evidence/verification-bundle.json) · [Original Preparation](evidence/original-preparation.json)

| Command | Boot | Render | Action | Effect |
| --- | --- | --- | --- | --- |
| [Bundled Google Translate](images/packaged-bundled-google-translate.png) | Cold start and reopen | Translation view and saved language set | Save French as a language set | The French set persisted after restart |
| [Kaomoji Search](images/packaged-bundled-kaomoji.png) | Cold start and restart check | Upside Down Lenny result | Search, attempt Copy, then disable | The test blocked clipboard Copy and the disabled setting persisted |
| [Can I Use](images/packaged-bundled-can-i-use.png) | Cold start and reopen | All 14 Node.textContent detail rows | Open a link, return, change preferences, and reopen | The test blocked browser launch and retained the query and preferences |
| [Chrome Search Tabs](images/reviewed-google-chrome.png) | Worker started and retired | Fixture Tab | Open from search | The tab fixture returned fixed rows and refused Fetch |
| [Google Translate](images/reviewed-google-translate.png) | Worker started and retired | 你好 | Open from search | Four requests received the translation fixture’s responses |
| [Kill Process](images/reviewed-kill-process.png) | Worker started and retired | FixtureProcess | Open from search | The fixture provided the process list |
| [VS Code Search Recent Projects](images/reviewed-visual-studio-code-recent-projects.png) | Worker started and retired | Fixture Project and the application lookup warning | Open from search | The fixture supplied the project |
| Chrome New Window | Worker reached the window request | No-view command | Request window closure | The test refused window closure and HUD |
| Pick Color | Worker reached the window request | No-view command | Request window closure before color sampling | The test refused window closure |
| Instant Translate and Copy | Worker reached the selection request | No-view command | Request selected text and HUD | The test refused both requests |
| Slack Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Notion Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Spotify Now Playing | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Homebrew Services | Worker ran the menu command | Controlled Homebrew Services menu | Select Start for the fixture service | The fixture handled Start and the test refused HUD |
| Color Picker Menu | Worker ran the menu command | Saved color and disabled picker | Select the saved color and request Copy | The test refused clipboard Copy |

VS Code displayed **Failed to fetch latest data** and **Application lookup is no longer current** alongside the fixture row. The separate signed Open check waited for the lookup and verified accepted and refused callbacks with private data. [Signed Open Check](../2026-11-27-raycast-current-release-candidate/evidence/signed-open.json) The seven captures use a dark emulated 1512 × 949 CSS viewport at 2× scale. Native link delivery, the remaining macOS integrations, physical keyboard and VoiceOver, live provider sign-in, and final release acceptance remain open.
