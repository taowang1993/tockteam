# Inactive Installed TockLauncher Checks

The disposable signed Mac copy of product revision `2a716ecf` passed all 15 installed command scenarios across four profiles. The scenarios covered three bundled commands, four reviewed command views, seven guarded routes and the Color Picker menu. They used reviewed test data and left the active app in focus.

All five app visits quit normally and all 811 observed processes retired. The four private profiles, temporary installations and verification copy were removed. Both default command-link handlers matched before, during and after testing. The signed candidate is retained.

The first attempt stopped during setup when macOS’s authorization process appeared. Its origin is unknown. No test app launched. All nine observed processes retired, and the abandoned test files were removed before the retry.

The verification copy used the candidate’s application archive with a separate app identity. Normal signing, real provider actions and remaining native and operator checks stay open. [Verification Receipts](proof.json)

## Command Results

| Command | Boot | Render | Action | Effect |
| --- | --- | --- | --- | --- |
| [Bundled Google Translate](evidence/packaged-bundled-google-translate.png) | Cold start and reopen | Translation view and saved language set | Save French as a language set | The French set persisted after restart |
| [Kaomoji Search](evidence/packaged-bundled-kaomoji.png) | Cold start and restart check | Upside Down Lenny result | Search, request Copy and disable the command | The test refused clipboard Copy and the disabled setting persisted |
| [Can I Use](evidence/packaged-bundled-can-i-use.png) | Cold start and reopen | All 14 Node.textContent detail rows | Request Open in Browser, go Back, change preferences and reopen | The test refused browser launch and retained query and preferences |
| [Chrome Search Tabs](evidence/reviewed-google-chrome.png) | Worker started and retired | Fixture Tab | Open from search | The tab fixture returned its rows and refused Fetch |
| [Google Translate](evidence/reviewed-google-translate.png) | Worker started and retired | 你好 | Open from search | Four requests received the translation fixture’s responses |
| [Kill Process](evidence/reviewed-kill-process.png) | Worker started and retired | FixtureProcess | Open from search | The test used a fixture process list |
| [VS Code Search Recent Projects](evidence/reviewed-visual-studio-code-recent-projects.png) | Worker started and retired | Fixture Project and “Application lookup is no longer current” | Open from search | The fixture supplied the project with the application lookup unavailable |
| Chrome New Window | Worker reached the window request | No-view command | Request window closure | The test refused window closure and HUD |
| Pick Color | Worker reached the window request | No-view command | Request window closure before color sampling | The test refused window closure |
| Instant Translate and Copy | Worker reached the selection request | No-view command | Request selected text and HUD | The test refused both requests |
| Slack Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Notion Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Spotify Now Playing | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Homebrew Services | Worker ran the menu command | Controlled Homebrew Services menu | Select Start for the fixture service | The fixture handled Start and the test refused HUD |
| Color Picker Menu | Worker ran the menu command | Saved color and disabled picker | Select the saved color and request Copy | The test refused clipboard Copy |

The seven captures use an emulated 1512 × 949 CSS viewport at 2× scale in Default Dark. Three captures match the previous review byte for byte. The remaining four show the expected command and fixture states, including the VS Code application lookup warning.

The raw result records the harness checkout in its `sourceRevision` field. Each test used the package and runtime bytes bound to the signed `2a716ecf` candidate. [Per-Command Receipts](command-outcomes.json)
