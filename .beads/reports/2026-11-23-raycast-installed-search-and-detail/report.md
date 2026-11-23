# Installed Mac Check for Search and Detail

Signed TockLauncher 0.1.14 (bf68cb1b) opened a first-party extension through root search on the main Mac display. All four checks passed in one installed session. [Installed results](evidence/installed.json)

| Check | Observed behavior |
| --- | --- |
| Search during composition | The selected result stayed in place during the pinyin draft and after Cancel. Committing the Chinese character advanced the results once. A subsequent ordinary edit advanced them once more. |
| Detail loading | The extension displayed its content and a progress bar named **Loading Detail**. Choosing **Finish Loading** cleared the busy state, removed the bar and updated the text in the same view. |
| Loose Markdown list | The list item kept two visible paragraphs before and after loading finished. |
| Inline code | Converting a line ending to a space preserved the surrounding spaces. The rendered code contained three spaces between `left` and `right` in both states. |

The check drove the launcher’s own input controls. Chromium marked composition start and update events as trusted and both end events as untrusted. Both focus observations recorded zero focused test windows. Physical input-method use and spoken VoiceOver remain open. The selected-row Detail has separate browser and packaged-worker evidence. [Installed event sequence](evidence/installed.json)

The app and its extension worker stopped. All 59 observed processes exited, and the temporary installation, profile and test directory were removed. The 15-command compatibility run remains associated with signed 39ccba43. [Process record](evidence/processes.json) · [Terminal result](evidence/terminal.json)
