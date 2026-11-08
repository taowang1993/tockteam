# Saved-Menu Cold Status Item Width Comparison

The signed Electron **5d3eb100** process restored the same sealed 64-menu roster four times in variable, fixed, fixed, and variable order. The packaged addon authenticated all eight native file batches per restore before publication. Two separately signed timing addons used identical source with a compile-time switch and separate Objective-C class names. At most 64 items were live at once. [Launch Scope](evidence/launch-scope.json) · [Probe Source](source/menu-native-width.diff) · [App Receipt](evidence/app.json)

| Pass | Creation | Explicit Width Updates | Native Update Calls | Publication | Final Validation and Publication |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Variable | 64 | 108.90 ms | 113.36 ms | 326.67 ms |
| 2 | Fixed | 0 | 86.45 ms | 90.12 ms | 298.96 ms |
| 3 | Fixed | 0 | 88.56 ms | 92.28 ms | 296.16 ms |
| 4 | Variable | 64 | 111.49 ms | 115.61 ms | 321.25 ms |

All four passes matched the final native readback for every item, including width, title, tooltip, image size and template flag, line break mode, and the attached disabled **Loading…** row. Each item closed once and reported its native state and callback handles released. All 64 placeholder wire hashes matched the earlier signed trace in every pass. The readback ran during teardown, outside the native update and publication times. These checks measure native properties and teardown. [App Receipt](evidence/app.json) · [Earlier Signed Trace](../launcher-saved-menu-native-update-attribution/report.md)

Pair 1 fixed-width difference was 22.44 ms for native updates and 23.24 ms for publication. Positive values favor fixed width. Pair 2 fixed-width difference was 22.93 ms for native updates and 23.33 ms for publication. Positive values favor fixed width. The preselected gate required matching native state, all 64 fixed items starting at their final width, at least 5 ms less native update time in each pair, and faster publication in each pair. The fixed-width candidate met the threshold for a product trial. [Paired Verification](evidence/verification.json)

The independent review caught a missing method registration in the first private probes. The corrected probes registered the full method array before Electron launched and retained the same sealed fixture. The app and supervisor exited normally. All 15,565 protected files matched and all nine owned roots were removed. [Prelaunch Correction](evidence/prelaunch-correction.json) · [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)
