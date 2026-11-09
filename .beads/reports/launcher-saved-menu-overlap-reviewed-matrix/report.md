# Approved Command Matrix for the Signed Launcher

Signed build **5f4d5be5** passed the controlled installed matrix for all 12 approved commands from nine exact extension builds. The four views, seven guarded cases and Color Picker each ran from a disposable installation. The runs used the October 29 approved test data and matched all 142 approved files, including their executable bits. [Current Views](../launcher-saved-menu-overlap-reviewed-views/report.md) · [Guarded Commands](../launcher-saved-menu-overlap-reviewed-guards/report.md) · [Color Picker Verification](color-menu.json)

| Extension | Command | Boot | Render | Action | Effect |
| --- | --- | --- | --- | --- | --- |
| Google Chrome | **Search Tabs** | Opened View | **Fixture Tab** | Returned to Search | Fixture process responses and one expected fetch denial |
| Google Chrome | **Create New Window** | Ready | No View | Requested window close and HUD | Both requests refused |
| Google Translate | **Translate** | Opened View | **你好** | Entered `hello` | Fixed translation responses |
| Google Translate | **Instant Translate Copy** | Ready | No View | Requested selected text and HUD | Both requests refused |
| Kill Process | **Kill Process** | Opened View | **FixtureProcess** | Returned to Search | Fixture process-list response |
| VS Code Recent Projects | **Search Recent Projects** | Opened View | **Fixture Project** | Returned to Search | Application lookup refused |
| Color Picker | **Pick Color** | Ready | No View | Requested window close | Window close refused |
| Color Picker | **Menu Bar Color Picker** | Ready | **Favorites** in the test menu | Selected **#3B82F6** | Clipboard request refused |
| Slack | **Open Channel** | Stopped Before Ready | — | Requested stored credentials | Credential read refused |
| Notion | **Search Notion** | Stopped Before Ready | — | Requested stored credentials | Credential read refused with the optional app preference blank |
| Spotify Player | **Menu Bar Player** | Stopped Before Ready | — | Requested stored credentials | Credential read refused |
| Brew | **Services Menu Bar** | Ready | **Homebrew Services** in the test menu | Selected **Start** for **fixture-service** | Fixture process call and HUD refusal |

Menu Bar Color Picker showed the saved color, kept **Pick Color (Unsupported)** disabled and dispatched one action. The clipboard guard refused the expected request. The tray and child closed, all 126 observed identities were absent, and all 16,153 protected files matched. Removal preserved 1,414 profile entries and retired both run directories after exact receipt archival. [Color Picker Verification](color-menu.json)

The separate **Search Notion** run used the command's original optional **Notion** default. The matching catalog supplied validated app metadata. The empty catalog left the preference unset. Both children reached the credential-read guard before Ready and closed. [Notion Verification](notion-default.json)

The Notion app and supervisor passed. The outer verifier exited 1 because the two shutdown snapshots shortened the root process command. A read-only replay joined the root identities, verified the recorded spawn arguments and matched the exact installed path and private profile of four renderer processes across both censuses. It also replayed the original trace checks against the authenticated compiled resolver. All 135 observed identities were absent, all 16,153 protected files matched, and both run roots retired after preserving the 1,426-entry profile through copy removal. [Notion Verification and Reconciliation](notion-default.json)

The same signed archive has separate installed evidence for the bundled **Translate**, **Search Kaomoji** and **Can I Use** commands. Live provider sessions, physical macOS effects, accessibility and hands-on release acceptance remain open. [Bundled Commands](../launcher-saved-menu-overlap-current-installed/report.md)
