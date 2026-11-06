# Packaged Icon Editor Refresh Verification

The fresh signed package passed the early Back search and symbol-grid checks, then reopened successfully with the saved icon. Two earlier confirmed findings are verified fixed; no new confirmed product finding was recorded. The four reviewed original captures are published unchanged with this evidence.

## Previously Reported Findings Verified Fixed

1. **[P2] Early Back during a pending enable could leave search results stale.** The product fix at `240e67e6a768bf3e2a88ea6a83ed53a1fcb7b47e` is verified in the current packaged app. With Enable still pending, the proof performs Enable and Back in the same task; Search then shows both fixture commands.

2. **[P3] Browser list bullets appeared outside symbol cells.** The product fix at `0d7fa867c4d41db8055d5fa60e7e314a98204558` is verified in both sessions. The symbol picker is a four-column, 32-item `UL` grid with list markers disabled; the reopened editor retains the same layout.

## Current Packaged-App Evidence

The icon editor was exercised in two launches of one isolated private profile. While the extension was disabled, the proof saved a red star icon, changed the unsaved draft to blue, opened Preferences to confirm the editor was hidden, then returned and confirmed the blue draft remained while the saved red icon persisted. After enabling, the early Enable-then-Back path returned to Search with both `Inherited Icon Command` and `Own Icon Command`. The inherited command displayed the saved red-star marker; the command-owned icon remained green. Reopening the app preserved the red icon. Reset to Original restored the packaged default marker and a usable Symbol control. Neither fixture command was run, and neither session auto-ran a command.

Root inspected all four original PNG captures at 3024×1898 pixels (1512×949 CSS pixels at 2×), in dark mode without a skin, and reviewed six pixel samples with ±2 channel tolerance. The visible evidence included the red-star editor preview, Preferences hiding the editor, both search markers, and the reset state. Capture filenames:

- [packaged-icon-editor-saved-red.png](captures/packaged-icon-editor-saved-red.png)
- [packaged-icon-editor-preferences-hidden.png](captures/packaged-icon-editor-preferences-hidden.png)
- [packaged-icon-editor-enabled-results.png](captures/packaged-icon-editor-enabled-results.png)
- [packaged-icon-editor-original-results.png](captures/packaged-icon-editor-original-results.png)

The native checks covered two unused ABI 6 constructor/close paths, eight shared job slots with ninth-request refusal for both symbol and artwork jobs, invalid-name rejection and recovery, and normal valid requests. This is not the full artwork matrix; `tockteam-qwzg.10.3.3.3` remains open. Consumer and supervisor actor counts were 60 and 57, respectively, and are not combined.

All five payload-integrity flags passed. The 14,178 protected files had no changes; no SecurityAgent appeared; no owned processes remained; cleanup passed; and both app sessions quit cleanly. The verification session 92840 ended with exit 0 and was retired, with no later process query.

## Evidence Pins

Root admission: `refresh-grid-icon-proof-root-admission-04.json` (5,790 B, SHA-256 `821c8f73016c0e801fcf0e35a19a3835694b7ee06fbed935e34e2a42ee6cab8e`). Raw consumer result: `/private/tmp/raycast-packaged-desktop.noindex-zpDIF9/result.json` (60,564 B, SHA-256 `4107ac1226f02c1dbd8926db3567326119bc2c5ec51f9654a2a59acc362c2223`). Supervisor result: `/Users/taowang/projects/tockteam/.cache/raycast-icon-editor-supervision.noindex-gYEVLX/supervisor-result.json` (25,767 B, SHA-256 `eb7efe912c70c5b7bae3b9a63cd6cade31ad8564b11a10b0b5b49b4ba3d6b3aa`). The packaged proof is `15f557876d043b5dd54fe47555a60e7ced956c1b333364e0d46a69c1cae3ac39`; its source ASAR is SHA-256 `5fd038787bc1aea4322075ab993d7a81734d59ef6e023eedf8044de84f943e03`. Current source revision was `abf5f1981e5486b4e9835ef2d04dd8059d04f632`.

Map receipt `5700c906` binds 13 rows to ten current sources. Renderer/preload maps are embedded and match the archive. The Main map is retained in the accepted clone/CPU evidence and binds the exact packaged Main body; it is not embedded. Verification scene SHA `d7150505` is committed at `abf5f198`, with 48 focused checks and noEmit 0. Prior Main 86-case and UI 23-case reports remain separate source evidence.

## Qualification and Remaining Acceptance

Each app session emitted one handled `desktop:tocktutor-dispatch-next` error: `Desktop IPC sender is unavailable`. The raw output is preserved in the consumer record. The zero-errors statement applies only to the Launcher page, console, and requests; this report does not call the whole app error-free or characterize that diagnostic as intentional or benign.

The run used the existing authorized main-display allowance and did not request an extended-display guard. This app run made no system installation. Signing is documented in the separate package report. The four allowlisted captures are copied unchanged; the original consumer publication flag remains false. Human acceptance, the full native artwork matrix, provider/installed acceptance, the open 735.324 ms saved-menu restore pause, and the complete 37/131/EXACT3+extras goal remain outstanding.
