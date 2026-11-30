# TockLauncher Installed Compatibility Checks on macOS

All 15 controlled scenarios passed on the signed ca191eed application code. Four disposable installations exercised three bundled extensions and 12 reviewed commands from nine approved builds. The five app sessions quit normally. All 870 observed processes retired, and cleanup removed the four profiles and the test app. Both default link handlers matched before, during, and after the checks. [Run Receipts](evidence/verified-matrix.json)

The test bundle used a separate application identifier and omitted the URL declarations. Its application archive and executable payload matched the signed candidate. The outer property list and executable signature were the only file differences across 293,015 bundle entries. This is evidence for controlled test data and the documented application scenarios. [Bundle Comparison](evidence/verification-bundle.json)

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

The VS Code fixture displayed **Failed to fetch latest data** and **Application lookup is no longer current** alongside **Fixture Project**. I checked all seven captures at the emulated 1512 × 949 CSS viewport at 2× scale with the built-in dark theme. [Capture Review](evidence/capture-review.json)

The timed iPad choice, live macOS integrations, provider authorization, normal release signing identity, and final release acceptance remain open.
