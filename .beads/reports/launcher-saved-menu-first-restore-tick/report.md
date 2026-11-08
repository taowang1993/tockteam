# First Event-Loop Tick After Restoring Saved Menus

The private signed **dbc9f6dd** app restored 64 saved menu items on the full 25,415-file fixture. The observer sampled the first tick with all 64 handles still open, then closed each handle once and measured a separate tick after teardown. All placeholder wires matched the prior run on the same package. Eight native groups completed their late file checks, and all 15,654 protected files matched. The app and supervisor exited normally. [Signed Result](evidence/app.json) · [Scope](evidence/launch-scope.json) · [Retirement](evidence/retirement.json)

| Signed Timing | Observed Duration |
| --- | ---: |
| Longest Event-Loop Gap Through First Live Tick | 480.94 ms |
| Final Validation | 231.55 ms |
| Publication | 97.47 ms |
| End of Publication to First Tick With Handles Open | 151.84 ms |
| Close Loop | 15.63 ms |
| End of Teardown to Next Tick | 8.78 ms |

The 151.84 ms interval occurred before any close and had zero observed overlapping GC. This is one sample with the close moved past the first observer tick. The earlier 347.35 ms observation included inline closure. The two windows describe different measurements on the same app. The first live tick leaves a substantial delay unassigned. [Timing Data](evidence/timings.json) · [Prior Inline Close Run](../launcher-saved-menu-native-revision-checks/evidence/product-app.json)

Three inert controls exercised the emitted measurement with successful restore, rejected restore, and lost currentness. They observed 64 unclosed handles at the first tick on success and one close per handle on every path. Independent review approved the bounded launch. [Inert Controls](evidence/inert-controls.json)

## Retained Directory Descriptor Trial

A separate compact trial compared retaining the opened leaf descriptor through path resolution with the current second open. Both arms used one packaged native addon, eight late checks and identical wires. State-directory opens fell from 256 to 128 and JavaScript metadata reads from 18,354 to 17,582. Seven pairs saved a median 2.20 ms after the native reads and 3.54 ms in final validation, below the preset 3 ms and 5 ms thresholds. The timing variant stays experimental. [Compact Comparison](evidence/retained-leaf-comparison.json)

The replacement control exposed a distinct bug. The existing walk admitted a final directory identity that disagreed with the leaf in the observed ancestry when the directory was swapped during path resolution. The trial variant refused the replacement. The compact fixture was removed.

## Directory Ownership Correction

The compact trial and public restore test confirmed one finding.

1. **P2, Replaced Saved-State Directory Admitted Before Reading.** The restore read 306 bytes from a substituted state directory before the later ancestry check rejected it. **7301a016** binds the final directory open to the first observed leaf. If macOS canonicalizes the path, the physical walk must also reach that identity. The public regression now reads zero bytes from the replacement and preserves both directory trees. It passes under the canonical temporary path and the macOS alias. All 215 focused tests and TypeScript passed. Parent and independent reviews applied code simplification, security and hardening, and performance optimization with zero remaining material findings. The signed timing above measures **dbc9f6dd**. [Directory Check](../../../src/user-raycast-owned-directory.ts) · [Verification](evidence/directory-ownership-verification.json)
