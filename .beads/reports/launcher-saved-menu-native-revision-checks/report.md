# Saved-Menu File Revision Checks

**dbc9f6dd** retains each admitted native batch’s file identities and checks them on up to four joined lanes after all file reads return. The native check compares device, inode, mode, size, and nanosecond modification and change times. Each result can be checked once. Selection, directory, catalog, and saved-state checks still run before publication. Older bridges use the TypeScript file check.

A compact profile attributed 13.90 ms to 8,256 pathname metadata reads and 3.94 ms to directory enumeration. Digest ordering and framing took 0.70 ms. A serial native recheck saved 1.78 ms after the last batch and missed the 4 ms threshold. The four-lane prototype saved 7.48 ms in the same phase and passed its timing and file-change checks. [Planning Profile](evidence/planning.json) · [Serial Trial](evidence/serial-comparison.json) · [Four-Lane Trial](evidence/group-comparison.json)

The public ordering and sparse-vector tests failed before the feature. Independent review also found that inherited verifier functions and vector slots could bypass checks in the draft. Both public controls reproduced the issue. The bridge now reads own data properties, and both controls pass. All 167 focused tests and TypeScript passed. The arm64 and x86_64 addon slices passed strict signature verification. [Verification](evidence/verification.json) · [Hardening RED](evidence/hardening-red.json) · [Focused Tests](evidence/focused-tests.json)

The final compact comparison loaded one production addon and used its legacy and grouped exports in alternating order with the two source versions. Each arm warmed up once and ran seven timed passes with 64 placeholder wires and one close per button. All wires and receipt reads matched. The candidate ran eight late native checks across 8,128 files and refused real same-size edits, inode replacements, symlinks, mode changes, missing files, and reuse of a consumed verifier. The sealed fixture was removed. [Probe](source/compact-comparison.mjs) · [Raw Comparison](evidence/compact-comparison.json)

| Compact Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| JavaScript Path Metadata Reads During Final Validation | 26,482 | 18,354 |
| Median After Last Native Batch | 43.61 ms | 34.82 ms |
| Median Final Validation | 132.92 ms | 123.90 ms |
| Median Longest Event-Loop Gap | 133.72 ms | 124.47 ms |

The paired median saved 8.79 ms after the last native batch and 9.66 ms in final validation. Final validation improved in all seven pairs.

## Full Signed Electron Measurement

The private **dbc9f6dd** package passed strict signature verification. Only compiled Main and the native addon changed across 3,895 ASAR entries. The signed runtime, CLI and branding matched the prior package. The archived **b5b13a45** run and the candidate used the same measurement boundaries and full fixture recipe. The candidate explicitly counted eight group checks after the eight native reads. All 64 normalized wires matched, every AppKit item closed once, and no click, tracking, open, or send callbacks fired. The app and supervisor exited normally and all 15,614 protected files matched. [Static Inspection](evidence/package-static.json) · [Package Seal](evidence/package-proof.json) · [Signed Run](evidence/product-app.json) · [Archived Reference](../launcher-saved-menu-production-width/evidence/product-app.json)

| Signed Measurement | Prior Signed App | Candidate |
| --- | ---: | ---: |
| Longest Observed Event-Loop Gap | 396.67 ms | 347.35 ms |
| Final Validation and Publication | 351.05 ms | 289.69 ms |
| Final Validation | 254.88 ms | 194.64 ms |
| Native File Reads | 120.31 ms | 113.60 ms |
| After Last Native Batch Before Publication | 79.18 ms | 41.41 ms |
| Native Publication | 96.17 ms | 95.05 ms |
| After Teardown Within the Longest Gap | 39.54 ms | 51.72 ms |
| Restore Wall Time | 1676.69 ms | 1628.31 ms |

This is one measurement per package. The candidate includes both the immediate saved-state change and the grouped native file checks. The longest gap fell by 49.32 ms. Final validation still accounts for 194.64 ms and publication for 95.05 ms. The performance issue and whole-product acceptance stay open. [Timing Data](evidence/timings.json) · [Retirement](evidence/retirement.json)

## Remaining Time in the Current Build

Five compact pairs used the current signed addon and matching 64-menu inputs. The instrumented final pass measured 126.51 ms versus 123.98 ms without span hooks. Both arms opened the same catalog and member receipts, made 18,354 JavaScript pathname metadata reads in the warm-up, produced the same wires, and removed the fixture. [Profile Driver](source/post-native-profile.mjs) · [Raw Profile](evidence/post-native-profile.json)

| Work After the Last Native Read | Compact Median |
| --- | ---: |
| Installation Snapshots | 17.75 ms |
| Saved-State Read Within Installation Snapshots | 14.37 ms |
| Opening and Closing State Ancestry Checks Within Saved-State Read | 6.32 ms + 6.01 ms |
| Catalog Namespace Rechecks | 12.85 ms |
| Grouped Native File Checks | 3.95 ms |
| Selection and Directory Checks | 1.13 ms |

The compact profile assigned all but 0.09 ms of the instrumented post-read interval. The largest current costs are saved-state and catalog ancestry checks. The signed run measured 51.72 ms between proof-only teardown and the next observer tick. Its only GC event overlapping the longest gap ended during validation. The observer calls `app.isReady()` and waits for `setImmediate` after the last close returns. The residual remains unassigned. A bounded follow-up can observe the first tick after publication before closing the proof handles. [Profile Summary](evidence/post-native-summary.json)
