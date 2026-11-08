# Guarded Commands in the Disposable Signed Mac App

Seven more reviewed command rows ran through Launcher search, the signed `151a39e3` Main and the packaged Node runtime. The test used one disposable installation and the exact approved builds. All seven children retired. [App Receipt](evidence/app.json) · [Launch Scope](evidence/launch-scope.json) · [Earlier Installed Views](../launcher-reviewed-installed-commands/report.md)

| Extension | Command | Installed-App Result |
| --- | --- | --- |
| Google Chrome | **Create New Window** | Main refused the window-close request |
| Color Picker | **Pick Color** | Main refused the window-close request |
| Google Translate | **Instant Translate Copy** | Main refused the selection read and the follow-up HUD requests |
| Slack | **Open Channel** | Main refused the stored credential read before Ready |
| Notion | **Search Notion** | Main refused the stored credential read before Ready |
| Spotify Player | **Menu Bar Player** | Main refused the stored credential read before Ready |
| Brew | **Services Menu Bar** | The menu controller dispatched **fixture-service → Start** to the child |

Brew projected **Homebrew Services** into an in-memory menu. The selected action made one intercepted request to start `fixture-service`. Its HUD request was refused and the child reported a failed outcome with the HUD error. [Brew Frames and Controls](evidence/app.json)

The first attempt stopped after four children when the verifier expected a registration request from Slack. Main had refused a stored credential read. The second stopped before Notion started because its optional application preference defaulted to the name Notion. The exact manifest and preference resolver reproduced that rejection offline. The final disposable profile left that optional input blank. The final scope also corrected two storage labels inherited by the first run. All 66 focused checks and TypeScript passed. [First Attempt](evidence/attempt-01-app.json) · [Second Attempt](evidence/attempt-02-app.json) · [Verification](evidence/verification.json)

The final app and supervisor exited normally. The test recorded zero focused proof windows, failed browser requests or remaining owned processes. All 15,509 protected files matched and all three disposable installations were removed. The signed source bundle matched after every attempt. [Placement](evidence/placement.json) · [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)

**Menu Bar Color Picker** remains open for installed execution. It uses Electron’s separate Tray path. Notion’s default application preference, live provider sessions, native presentation and human acceptance remain open.
