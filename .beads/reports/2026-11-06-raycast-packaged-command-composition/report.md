# Current Packaged Command Composition

The signed private Mac app passed the scoped first-party command flow on November 6, 2026. This closes only `tockteam-qwzg.8.4.8`. The full 37-group, 131-clause compatibility goal, with exactly three agreed exclusions and the approved extras, remains incomplete.

Verification source was `e7d0eceb56ef695901dfb9318237656d01f4a5e0`. The run reused the existing signed private app directly, without a new build, copy, or app installation. Package proof SHA-256 `cc2b97cf2e39258801ff81395e401b5e444017ddf1624d6278babe0037d68ae1` binds a current whole-bundle baseline. It does not establish upstream provenance or historical whole-runtime body/metadata revalidation.

## Observed Behavior

- Real packaged Main/preload/IPC/Node composition accepted the synthetic Primary Query and masked Primary Password inputs.
- The Actions popup opened and launched the first-party background command. Its completion metadata was observed.
- Open Sibling View handed control to a fresh target runtime with the expected inputs. The source stopped, target draft metadata updated, and the saved primary command stayed unchanged.
- The target had no Actions; both its trigger and popup were hidden.
- After a clean quit and restart, command installation/enabled state, the selected primary command, and target metadata were retained. No command ran automatically.
- Both sessions quit cleanly.
- Each session loaded the packaged native ABI 6 module, created an unused controller, and closed it. Neither probe created a visible native menu or posted global input.

## Result and Cleanup

The consumer ran from 05:48:58.840 to 05:51:14.444 UTC. The [final consumer result](result.json) reports checksPassed and cleanupPassed true; all ASAR/native/source-bundle checks passed. Errors, failed requests, changed protected files, remaining owned processes, and unowned marker matches are empty. The consumer records no SecurityAgent appearance.

The [supervisor result](supervisor-result.json) reports exit 0, stopped, and verificationProcessComplete true. It recorded 86 process observations; the consumer recorded 96. Both watchers report no remaining owned processes. These counts are separate observations, not a combined distinct-process total.

The private profile and unpublished capture root were retained. The signed source app, its full current-baseline bundle seal, ASAR and native module, tracked source, and protected output files remained unchanged. The original installed app and user profile were untouched.

## Screenshots

Four original PNGs were independently hashed against the producer result, their PNG dimensions were checked, and all were visually inspected. Each is 3024 × 1898 pixels with a 1512 × 949 CSS viewport at DPR 2, built-in dark appearance, no skin, and no renderer Node integration. The masked input, readable Actions popup, target-only draft, and reopened metadata are visible.

| State | Capture |
| --- | --- |
| Command Inputs | [Open](packaged-command-inputs.png) |
| Actions Open | [Open](packaged-actions-open.png) |
| Command Handoff | [Open](packaged-command-handoff.png) |
| Reopened App | [Open](packaged-command-reopened.png) |

![Command Handoff](packaged-command-handoff.png)

Geometry was emulated. Physical-screen fidelity and final human visual acceptance remain open. The route used pre-entry nonfocusable/showInactive placement and authenticated own Electron focus checks. Global macOS frontmost state was not independently asserted.

## Review and Preserved Failure

Root and independent reviews applied simplification, security, and performance perspectives to the launch wiring and concrete scope. The actual first launch refused a numeric/string directory-identity mismatch before opening logs or starting a worker/app. Root corrected only scope serialization, retained the failed scope/result, and obtained independent confirmation of matching string identities before the successful run. No source or package code changed.

The [failed prelaunch record](attempt01-prelaunch-failure.json), [original scope](attempt01-scope.json), and [original launch review](attempt01-launch-review.json) remain qualified as failed preparation. The successful [scope](launch-scope.json) and [launch review](launch-review.json) identify the corrected input. The [pre-cleanup checkpoint](checks-before-cleanup.json) correctly reports cleanup incomplete; only the final result establishes cleanup. Exact file bytes/hashes are retained in the [manifest](manifest.json).

Confirmed findings: 1 launch-input issue, corrected; 0 current product findings in this finite flow.

1. **P2 — Directory Identity Types.** In [attempt01-scope.json](attempt01-scope.json), numeric directory fields did not match the supervisor’s string identity fields. The guard refused before opening logs or starting a worker/app. The corrected [launch-scope.json](launch-scope.json) uses string F7 values; Root checked the comparison, independent review confirmed it, and the actual run passed.

This used synthetic first-party commands in a private profile, with network calls rejected in the fixture. It does not rerun or establish the broader nine-output third-party matrix, provider accounts, native menu interaction, clipboard, global shortcuts/input, Keychain, full fidelity, or whole-product acceptance. No native64 benchmark or completed human-step replay occurred; the saved 735.324 ms pause remains open.
