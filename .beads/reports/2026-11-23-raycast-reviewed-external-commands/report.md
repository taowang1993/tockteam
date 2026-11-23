# Twelve External Raycast Commands on the Signed Mac Release

TockLauncher 0.1.14 for Mac arm64 ran 12 selected commands from nine reviewed external extension builds. Four commands rendered their expected test data. Six returned the expected permission refusals, Brew operated on a simulated service, and the saved-color command displayed the test favorite and refused to copy it. Together with the three bundled commands, all 15 selected commands have now run on signed release `39ccba43`. [Machine results](proof.json)

| Command | Observed Result |
| --- | --- |
| Chrome Search Tabs | Displayed Fixture Tab and its actions. The isolated run declined the extension’s additional fetch request. [Screenshot](captures/reviewed-google-chrome.png) |
| Google Translate | Displayed 你好 for “hello” using fixed translation replies. [Screenshot](captures/reviewed-google-translate.png) |
| Kill Process | Displayed FixtureProcess with its test CPU and memory values. [Screenshot](captures/reviewed-kill-process.png) |
| VS Code Search Recent Projects | Displayed Fixture Project. The refresh also showed “Application lookup is no longer current,” as it did on the previous release. [Screenshot](captures/reviewed-visual-studio-code-recent-projects.png) |
| Chrome Create New Window and Color Picker Pick Color | The host refused window closing for both commands. Chrome’s subsequent HUD request was also refused. |
| Instant Translate Copy | The host refused the selected-text request and subsequent HUD request. |
| Slack Open Channel, Search Notion, and Spotify Menu Bar Player | All three received “OAuth credentials are unavailable.” |
| Brew Services Menu Bar | Start reached the simulated fixture-service. The final notification was refused because the command could not show a HUD. |
| Color Picker Menu Bar | Displayed the saved favorite #3B82F6. Selecting it reached the host’s clipboard refusal. |

The Translate screenshot shows a serialized language pair in the selector. The extension supplied English to Chinese as its current value and offered a different preference item that also included French. It supplied no title for the current value. TockLauncher displayed the value verbatim, which also matches the pinned Tinycast dropdown implementation. The earlier signed release displayed the same text.

All three app sessions and their supervisors exited normally. The start and end checks recorded zero focused windows in every session. The four screenshots use the default dark appearance at an emulated 1512 × 949 viewport and 2× scale. Each run checked the same 17,846 protected files and removed its temporary application and backups. Each app logged one “Desktop IPC sender is unavailable” diagnostic. The top-level renderer-error and failed-request lists were empty.

The operating-system sampler observed all four view workers, three of the seven workers in the second batch, and the saved-color worker. The host recorded start and close for all seven in the second batch. Four commands have only the host’s individual process record. The runs used private test data and exercised no live provider sign-in, system clipboard copy, or real service change.

The first external run stopped before opening an extension because the new package omitted a Main-script checksum. The verifier now hashes `dist/main.js` in the signed archive when that field is absent. Both original package versions passed and mismatched values were rejected. The new regression failed before the change. All five focused checks and project TypeScript passed afterward. The locally committed verifier is `495fb4c2`. [Original failure](outer/views-first-failed-runner.stderr.log)
