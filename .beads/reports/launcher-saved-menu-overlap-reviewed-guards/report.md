# Seven Guarded Commands in the Signed Launcher

Signed build **5f4d5be5** passed seven command checks in a disposable macOS installation using the exact approved extension builds and test data. All seven command children closed. The guard outcomes matched the earlier signed run. [Verification](verification.json) · [Earlier Guarded Run](../launcher-current-reviewed-guards/report.md)

| Command | Observed Outcome |
| --- | --- |
| **Create New Window** | Main refused the window-close request and the follow-up HUD. |
| **Pick Color** | Main refused the window-close request. |
| **Instant Translate Copy** | Main refused the selected-text read and the follow-up HUD. |
| **Open Channel** | Main refused the OAuth credential read before the command reached Ready. |
| **Search Notion** | Main refused the OAuth credential read before Ready. This case used the optional app preference with a blank value. |
| **Menu Bar Player** | Main refused the OAuth credential read before Ready. |
| **Services Menu Bar** | The inert menu sent **Start** for **fixture-service**. The process fixture handled the request and Main refused the follow-up HUD. |

Main recorded all seven spawn and close pairs. The app census sampled three command children. The app and supervisor exited normally, and all 169 observed process identities were absent. All 16,151 protected files matched, and removal preserved 1,618 private profile entries. The two run roots retired after exact receipt archival. [Verification](verification.json)

Counting the four earlier views, the current signed build has passed 11 of 12 approved command executions. **Menu Bar Color Picker** and the two additional Notion app-catalog cases use separate fixtures. [Current Reviewed Views](../launcher-saved-menu-overlap-reviewed-views/report.md)
