# Installed File Opening With an Application

## Scope

This is a finite **PARTIAL** installed-tier result for three explicit-path opens of one fixed first-party test document in a temporary viewer. It used one private Applications copy, not a system installation. The freshly approved run invoked current `Action.Open`, legacy `OpenAction`, and direct `open(target, appPath)` in one original command session. The viewer was selected by its exact `.app` path; no chooser or default-app lookup was tested.

## Results

All three calls used `/private/tmp/raycast-packaged-desktop.noindex-q7gofR/owned-viewer/TockLauncher File Check.app` and the same original `owned-document.txt` target (73 bytes, SHA-256 `d33e7fd4826334997a56fb59eed5a94308a4986692be42eec6fb91f7b00f2754`). Each Main reply and matching SDK child outcome reported success, and the viewer emitted the corresponding `received` receipt with that same target, `visible: true`, and `focused: true`. The current and legacy `onOpen` callbacks checked the original target before updating their status. The original command session `da06b3a1-b217-4f7b-a242-d52db45016c8` remained in use through revisions 0–2.

The launcher capture shows `File Opening Ready` before the opens and `Direct Open API Succeeded` after them. Root viewed both captures: [ready](2026-11-18-raycast-installed-application-open/owned-application-open-ready-dark.png) and [completed](2026-11-18-raycast-installed-application-open/owned-application-open-completed-dark.png). These are launcher captures at emulated 1512 × 949 CSS pixels and 2× scale; they do not show the viewer window.

## Package and Cleanup

The private signed package and the already prepared, read-only-validated viewer are pinned in the [raw runtime receipt](../../.cache/raycast-installed-proof.noindex-9hWWK7/transition.noindex/result.json) and [package receipt](../../.cache/raycast-private-mac-package.noindex-s4pxHb/result.json). The package used Main source revision `ca2c9b15677b11c05d8e896016a49051f05c88f2`, SDK API revision `9cd4a8013388cc81600b4acf0247649bda323738`, native revision `a604b6ab000bc4bc0d8ad303dac5d6a47b7c959a`, and frontend revision `81ae4068533e5a7349992082aec58ed5798c9bb2`. The whole app was not built from current source.

Both apps exited normally with code 0 and were removed. All 48 observed actors retired; remaining-owned, unowned-group, unowned-marker, and protected-change arrays were empty; SecurityAgent did not appear. The 1,373-entry Main profile was preserved. The raw Electron source bundle, package ASAR, native module, all 18,262 source pins, and clean `ca2c9b1` checkout were preserved.

## Limits

This proves only these three explicit-path openings and their matching viewer receipts. The viewer receipts report visible/focused, but no viewer display ID or placement was recorded, so its display location is unverified. The screenshots show only the launcher, with emulated geometry. This does not prove a Finder/Open With chooser, default application, name or bundle-ID selection, Finder or Trash action, clipboard/account behavior, global input, physical geometry, native WindowServer or accessibility observation, VoiceOver, human acceptance, the full SDK family, or overall goal completion.

Main output retains an unattributed `desktop:tocktutor-dispatch-next` sender-unavailable warning. Empty renderer-error and failed-request arrays do not establish clean application output. The R1 raw-signature preparation failure and R2 directory-link-count preparation failure remain failed receipts; the successor read-only validation accepted the already signed viewer without replaying copy or signing. No new product defect was confirmed; the R2 issue was a preparation false negative. Previously committed `ca2` source checks had passed earlier; none were rerun for this report, and no fresh compiler or whole-SDK validation is claimed.

See the [proof JSON](2026-11-18-raycast-installed-application-open/proof.json) for pinned receipts, approval records, and cleanup details.
