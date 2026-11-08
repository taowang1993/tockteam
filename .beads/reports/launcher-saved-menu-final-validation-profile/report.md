# Saved Menu Final Validation Profile

The signed control **5d3eb100** and candidate **b5b13a45** recorded each native batch on the same clock as the final validation boundary. Subtracting the eight native calls separates the surrounding work into three intervals. Each signed column comes from one run. [Raw Signed Traces](../launcher-saved-menu-production-width/report.md)

| Part of the Synchronous Restore | Signed Control | Signed Candidate |
| --- | ---: | ---: |
| Before the First Native Batch | 17.56 ms | 23.59 ms |
| Between Native Batches | 21.94 ms | 31.80 ms |
| After the Last Native Batch Until Publication | 57.71 ms | 79.18 ms |
| Inside Native Batch Calls | 147.57 ms | 120.31 ms |
| Whole Final Validation Interval | 244.78 ms | 254.88 ms |
| Observer Gap After Teardown | 20.19 ms | 39.54 ms |

The observer recorded about 0.21 ms of garbage collection in the control’s post-teardown interval and zero observed garbage collection in the candidate’s interval. That interval measures the time until the next observer tick. The trace leaves the rest of that time unassigned. [Checked Partition](summary.json)

The compact staged-Node probe used the current Desktop restore entry and the ABI-6 native reader from the signed candidate. Five alternating pairs plus a warm-up per arm used the same 64-installation fixture and produced identical normalized wires, catalog and member receipt reads, and one close per button. The fixture held 8,643 files and 907,877 bytes. The timed controller used in-memory button handles. The median final span was 138.78 ms without span hooks and 139.54 ms with them. The median unassigned part of the instrumented final span was 0.20 ms. [Probe](probe.mjs) · [Samples](compact-samples.json)

| Work in the Compact Profile | Median Inclusive Time |
| --- | ---: |
| Bundle Planning | 22.56 ms |
| Bundle File Revision Rechecks | 12.76 ms |
| Installation Snapshots | 23.18 ms |
| Saved State Within Installation Snapshots | 19.99 ms |
| Opening State Ancestry | 6.04 ms |
| Repeated Ancestry Before the Read | 5.80 ms |
| Ancestry After the Read | 5.87 ms |
| Catalog Admission | 12.68 ms |
| Catalog Namespace Rechecks | 12.78 ms |

The compact profile attributes the largest part after the last native batch to installation snapshots, followed by catalog namespace checks and bundle file revision checks. The three ancestry walks account for most of the saved-state span. Their rows are nested within saved state and installation snapshots. Compact timings are separate from the full-size Electron sample. The first candidate will use the opening admission for the immediate read and retain the full check after the bytes have been read.

The staged process exited normally. Both profile arms matched the sealed fixture before cleanup, and the fixture was removed. The production addon and instrumented source files matched their pins.
