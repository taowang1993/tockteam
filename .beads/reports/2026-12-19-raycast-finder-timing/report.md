# Finder Selection and Cancellation

December 19, 2026 · `tockteam-qwzg.8.34`

**The live cancellation check remains open.** TockTeam Desktop identified the frontmost system Finder. The test verified the temporary window before requesting its selection. The first read returned a permission error. The native helper recorded zero sends to Finder, returned no items and exited. The eight-minute wait for **Request Finder Access…** ended without a recorded decision. The result does not establish whether the user denied access.

The three individual reveals and **Selection Matched** for the pair remain recorded in the [earlier checks](../2026-12-19-raycast-checks/report.md). [Selected text and paste](../2026-12-19-raycast-mac-permissions/report.md) passed in a separate launch.

## Evidence

The test used a private, ad hoc signed build from `c0045ad8`. The [timing patch](timing.patch) recorded timestamps around the native Finder send in the temporary build only. Launch Services opened a verified copy on the extended display with an isolated profile and the mock keychain. The test ran the selection reader, lookup and helper code in the app process. It used 24 synthetic files. The screenshot shows the visible selected rows. The app could not read the selection to confirm the full set.

The 37 focused tests and four timing checks passed. An offline rehearsal reproduced a missing start signal in the driver. After correcting the signal filenames and verifying the handshake, the simulation completed both cancellation paths, including a late reply with a new request pending. Only the permission stop was observed in the live app.

All attempts removed their temporary installations, profiles, sample files and disposable builds after checking for active processes and open files. One earlier attempt waited for read-only system references to clear. No production source changed.

## Verification and Retry

Run `node replay.mjs` from this directory to verify the [saved record](result.json) and patch against the recorded revision. This reads local evidence without contacting Finder.

On a fresh verified copy, let the operator use **Request Finder Access…** if needed. After a successful control read, time cancellation during a separate live read, check that a late reply cannot complete the next request, and verify that a fresh read succeeds. The earlier reveals need no repetition.
