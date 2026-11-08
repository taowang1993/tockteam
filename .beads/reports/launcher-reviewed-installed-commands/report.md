# Reviewed Commands in the Disposable Signed Mac App

Launcher search displayed all 12 reviewed commands from nine exact extension builds in signed arm64 product `151a39e3`. The installer created one private copy and the real Launcher opened four views through the signed Main process and the packaged Node runtime. Each child received its pinned test controls before extension entry and retired after **Back to Search**. [App Receipt](evidence/app.json) · [Launch Scope](evidence/launch-scope.json) · [Signed Package](../launcher-saved-menu-catalog-admission/signed/package-proof.json)

| Extension | Command | Installed-App Result |
| --- | --- | --- |
| Kill Process | **Kill Process** | Rendered **FixtureProcess** from the intercepted `ps` result |
| Color Picker | **Menu Bar Color Picker** | Search row visible |
| Color Picker | **Pick Color** | Search row visible |
| Google Chrome | **Create New Window** | Search row visible |
| Google Chrome | **Search Tabs** | Rendered **Fixture Tab** from the intercepted AppleScript responses |
| Google Translate | **Translate** | Entering `hello` rendered `你好` from fixed HTTP responses |
| Google Translate | **Instant Translate Copy** | Search row visible |
| Spotify Player | **Menu Bar Player** | Search row visible. Independent OAuth registration is required |
| VS Code Recent Projects | **Search Recent Projects** | Rendered **Fixture Project** from the child’s private project history |
| Slack | **Open Channel** | Search row visible. Independent OAuth registration is required |
| Brew | **Services Menu Bar** | Search row visible |
| Notion | **Search Notion** | Search row visible. Independent OAuth registration is required |

The Chrome child recorded the same blocked fetch as the earlier controlled matrix. VS Code displayed **Application lookup is no longer current** when the inactive app refused the lookup, while still rendering the private project. Translate's fixture supplies a one-target selection and a two-target preference entry, so the dropdown displayed the unmatched selection value as JSON. [Chrome Capture](captures/reviewed-google-chrome.png) · [Translate Capture](captures/reviewed-google-translate.png) · [Kill Process Capture](captures/reviewed-kill-process.png) · [VS Code Capture](captures/reviewed-visual-studio-code-recent-projects.png)

The capture pass used the default dark appearance at 1512 × 949 CSS pixels and 2× scale. The original PNGs were visually checked. The app and supervisor exited normally with zero focused proof windows, browser errors, failed browser requests or remaining owned actors. All 15,472 protected files matched, and the installer preserved the 1,621-entry profile during app removal. [Placement](evidence/placement.json) · [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)

The first two attempts stopped on the search-label assertion before opening a command. The third recorded all 12 rows and the Chrome view, then stopped because the verifier classified the expected blocked fetch as unexpected. The fourth passed after recording that specific denial while retaining the same controls. All 60 focused checks, TypeScript and four inert preload checks passed. [Verification](evidence/verification.json) · [First Attempt](evidence/attempt-01-app.json) · [Second Attempt](evidence/attempt-02-app.json) · [Third Attempt](evidence/attempt-03-app.json)

This installed pass covers search and the four listed views with approved test data. The earlier controlled action matrix covers nine Ready commands and 11 actions through its test providers. Installed execution for the eight discovery-only rows, actual provider sessions, native effects and final human acceptance remain open. Approved extension code runs with the launching account’s authority. The proof’s process and network controls cover the recorded calls. [Earlier Controlled Action Matrix](../2026-11-08-raycast-current-release-verification/matrix.md)
