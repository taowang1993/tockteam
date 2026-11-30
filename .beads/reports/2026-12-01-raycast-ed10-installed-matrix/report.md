# Current Installed Compatibility Checks on macOS

The ed10e7fb candidate passed all 15 controlled scenarios on macOS. The four disposable installations exercised three bundled extensions and 12 reviewed commands from nine approved builds. All five app sessions quit normally and all 867 observed processes retired. Cleanup removed the four private profiles and the test app. Both default link handlers matched before, during and after the checks. [Run Evidence](evidence/verified-matrix.json)

The disposable test bundle had a separate application ID, omitted both URL scheme declarations, and preserved the signed candidate’s application archive byte for byte. The runner verified the executable payload before signing the test copy. The applications ran inactive with private profiles and app-scoped input. [Bundle Comparison](evidence/verification-bundle.json)

| Command | Boot | Render | Action | Effect |
| --- | --- | --- | --- | --- |
| [Bundled Google Translate](../2026-11-30-raycast-current-installed-matrix/images/packaged-bundled-google-translate.png) | Cold start and reopen | Translation view and saved language set | Save French as a language set | The French set persisted after restart |
| [Kaomoji Search](../2026-11-30-raycast-current-installed-matrix/images/packaged-bundled-kaomoji.png) | Cold start and restart check | Upside Down Lenny result | Search, attempt Copy, then disable | The test blocked clipboard Copy and the disabled setting persisted |
| [Can I Use](images/packaged-bundled-can-i-use.png) | Cold start and reopen | All 14 Node.textContent detail rows | Open a link, return, change preferences, and reopen | The test blocked browser launch and retained the query and preferences |
| [Chrome Search Tabs](../2026-11-30-raycast-current-installed-matrix/images/reviewed-google-chrome.png) | Worker started and retired | Fixture Tab | Open from search | The tab fixture returned fixed rows and refused Fetch |
| [Google Translate](images/reviewed-google-translate.png) | Worker started and retired | 你好 | Open from search | Four requests received the translation fixture’s responses |
| [Kill Process](../2026-11-30-raycast-current-installed-matrix/images/reviewed-kill-process.png) | Worker started and retired | FixtureProcess | Open from search | The fixture provided the process list |
| [VS Code Search Recent Projects](../2026-11-30-raycast-current-installed-matrix/images/reviewed-visual-studio-code-recent-projects.png) | Worker started and retired | Fixture Project and the application lookup warning | Open from search | The fixture supplied the project |
| Chrome New Window | Worker reached the window request | No-view command | Request window closure | The test refused window closure and HUD |
| Pick Color | Worker reached the window request | No-view command | Request window closure before color sampling | The test refused window closure |
| Instant Translate and Copy | Worker reached the selection request | No-view command | Request selected text and HUD | The test refused both requests |
| Slack Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Notion Search | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Spotify Now Playing | Worker reached credential lookup | Credential refusal before Ready | Request OAuth credentials | The test refused credential access |
| Homebrew Services | Worker ran the menu command | Controlled Homebrew Services menu | Select Start for the fixture service | The fixture handled Start and the test refused HUD |
| Color Picker Menu | Worker ran the menu command | Saved color and disabled picker | Select the saved color and request Copy | The test refused clipboard Copy |

Five screenshots match the previously reviewed captures byte for byte. The fresh Can I Use and reviewed Translate screenshots show their expected fixture results at an emulated 1512 × 949 CSS viewport and 2× scale. The VS Code case still shows its known application lookup warning alongside Fixture Project. [Capture Review](evidence/capture-review.json)

Live command links, Finder and clipboard effects, physical keyboard acceptance, provider authorization and release signing remain open. [Evidence Index](proof.json)
