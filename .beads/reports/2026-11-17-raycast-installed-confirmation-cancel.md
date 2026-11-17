# Installed Confirmation Cancel and Session Preservation

## Scope

This is a finite installed-tier observation of two Cancel choices in one fresh private Applications copy. The copy was not installed into the system Applications directory. The confirmation is an owned, nonmodal HTML window inside Electron, not an AppKit alert.

The fixed first-party fixture was `owned-finder-presentations-proof`, command `show`, digest `e547e9559fe2c9e75ec5159859638cf2ad7c7c7eb5bb8fefff7f73a1350c02d1`, with source seal `bd8aec3ba9fbd46476e16466f2520a028638f12c3f43f3287ab56d7a2154651b` (7 files, 3 directories, 3,834 bytes). No fixture source ran during preparation.

## Observed Cancel Flow

Both `Dismiss Finder Artwork` choices returned `succeeded: true` and `result: false` to the same original child, PID 84557, and command session `f8281d0d-17af-4775-93ea-eec832e53fb9`. The requests were `alert-1` at revision 0 and `alert-2` at revision 1.

For each choice, the owned confirmation window was visible and parent-owned, but nonmodal, not focusable, and not focused. The window closed after the response. The post-dismissal capture shows the command still present with **Dismissed Finder artwork.** The selected legacy installation and its digest remained enabled and unchanged. Returning to Search retired the child, and the app exited normally with code 0.

The captures are [the first dark confirmation](2026-11-17-raycast-installed-confirmation-cancel/confirmation-cancel-first-dark.png) and [the command after Cancel](2026-11-17-raycast-installed-confirmation-cancel/confirmation-cancel-session-preserved-dark.png). Both record 1512 × 949 CSS pixels at device scale factor 2 (3024 × 1898 image pixels), dark appearance, and no active skin. Geometry was emulated. A repeated first-dialog capture had the same bytes and hash as the first capture; it remains private and is not published.

## Package and Cleanup

The run used one fresh private copy from the existing signed package. Its source revision was `b44a69e95adbfb2b5af17f22443b705f0b0f903e`; the proof source revision was `351e72243cb34be0135efb2a77e1c62c646c3a0a`. The package was not wholly built from the current source (`wholeAppBuiltFromCurrentSource: false`).

Cleanup passed: 50 observed actors retired; no owned processes, unowned group or marker matches, protected-file changes, or SecurityAgent appearance remained. The temporary app and backups were removed, the 1,377-entry profile was preserved, and source bundle, ASAR, and native payload checks remained unchanged. The empty environment root was identity-checked, confirmed empty, and removed.

The captured Main output still includes an unattributed `desktop:tocktutor-dispatch-next` sender-unavailable refusal. Empty renderer errors and failed requests do not establish that all application output is clean.

## Limits

This proof covers only two Cancel replies and continuation of the original command session in this private installed copy. It does not establish AppKit or native-modal behavior, default/control focus, physical input, remembered choices, VoiceOver, human acceptance, or complete SDK, family, or goal acceptance. The menu observer was not built or loaded; menu, primary-action, sibling-command, and light-appearance flows were not run.

The source-focused checks and review are pinned in the [proof JSON](2026-11-17-raycast-installed-confirmation-cancel/proof.json). Those checks do not broaden this runtime result.
