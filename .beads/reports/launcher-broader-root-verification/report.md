# Broader Root Verification

The corrected run at **a1ef23b7** passed all **1,006 selected root test files** with **6,790 passing checks, zero failures, zero cancellations and 46 skips**. TypeScript passed. The run used staged Node 24.20.0, four concurrent test files and a private temporary directory. The test runner took 389.95 seconds. [Verification](verification.json)

| Run | Files | Passed | Failed | Cancelled | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original Root Selection | 1,006 | 6,722 | 67 | 1 | 46 |
| Runner Environment Check | 3 | 57 | 0 | 0 | 0 |
| First Focused Rerun | 24 | 236 | 2 | 0 | 2 |
| Confirmed Focused Rerun | 24 | 238 | 0 | 0 | 2 |
| Corrected Root Selection | 1,006 | 6,790 | 0 | 0 | 46 |

The first run used a private file mask that changed the credential fixture's public mode, omitted staged Node from the build hook's path and inherited the temporary parent directory's group. The corrected runner uses a standard file mask, resolves child Node through the staged binary and assigns its own primary group to the private temporary root. All three affected files passed without edits. The fixture and proof commits **5b6c4de4**, **5715a930** and **a1ef23b7** bind current guarded Main callbacks, preserve the proof checks and verify cleanup through tracked process handles. The first focused rerun also exposed a stale history assertion and an error check that crossed VM contexts. Both passed in the confirmed rerun.

The default command covers 1,009 tracked root TypeScript test files. The selection includes 560 unchanged historical inputs, 137 from the coordinated Launcher run and 309 newly inspected files. The TockTutor Graph contrast check requires its own display runner. The menu build and trusted native effects test files are outside the authorized selection. The 46 reported skips are part of the default-mode results. The separate Launcher runtime run retains 25 passing first-party cases. [Coordinated Launcher Verification](../launcher-coordinated-source/owned-runtime.json)

Both root runs matched 15,960 tracked files, 207 compiled outputs, five staged inputs and the repository cache directory names. The first and corrected runs observed 2,159 and 2,152 process identities respectively. The outer test runners recorded residual fixture directories and exited 1. Independent retirement matched the exact private roots and their contents, confirmed all recorded actors absent and removed both roots. The two focused runs retired their private roots directly. [Verification](verification.json)

An offscreen lookup control used the current native symbol function. A single lookup per item saved about 0.9 ms across 64 warmed items, with matching image dimensions and template state. The first lookup in that fresh standalone process took 32.03 ms. The control exercised image lookup only. The signed timing comparison still leaves AppKit's restore pause open. [Four Signed Runs](../launcher-saved-menu-signed-full-comparison/report.md)

Private packaging and the signed controlled command matrix are recorded separately. Physical macOS integration, live provider checks, accessibility and hands-on review, the CommonMark notice and the remaining 64-menu pause stay open. [Current Signed Matrix](../launcher-saved-menu-overlap-reviewed-matrix/report.md)
