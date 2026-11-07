# Saved Menu Manifest Reuse

Product commit `5b8a55c8494fa753d5fc465b012aaf48ccfe9dfd` parses each authenticated manifest once during the final restore pass. Selection, creator identity and saved-menu launch validation share the parsed data within that snapshot. A fresh snapshot still reads the current bundle and the existing trust, member and saved-state receipts. All 64 cold placeholder wires matched across the comparison, and each handle closed once.

## Staged Node Comparison

| Phase | Before | After |
| --- | ---: | ---: |
| Catalog Ownership Before Bundle Reads | 14.01 ms | 13.92 ms |
| Bundle Planning and Batch Results | 21.02 ms | 19.71 ms |
| Revision and Selection Checks | 11.62 ms | 11.13 ms |
| Saved State and Identity | 23.84 ms | 18.75 ms |
| Catalog Ownership and Controller Verification | 13.88 ms | 14.11 ms |
| Final Catalog Validation | 84.51 ms | 78.49 ms |
| Restore and Simulated Close | 281.21 ms | 269.22 ms |

Each run used the real catalog, installation and restore controller on staged Node 24.20.0. The synthetic roster contained 64 installed menus with 125 command files per installation. The native read port returned known fixture digests, manifests and icons, and the native controllers recorded wires and closes. The timing covers TypeScript bundle planning, revision checks, receipt reads and saved-state validation. Native bundle I/O, AppKit publication and current signed-app timing require a separate run. The first iteration of each run warmed the fixture, followed by seven measured iterations. Each run removed its verified 907,877-byte fixture.

The final pass decoded 256 manifests before the change and 64 after. The probe still observed 256 catalog, 128 member, 64 selection, 64 trust and 64 saved-state receipt opens per final pass. The medians above describe individual phases and can differ from the sum of their parts. The previous signed Electron comparison measured a 389.89 ms final synchronous interval, including 147.60 ms of native checked reads and 123.47 ms of native publication. The signed-app performance issue remains open. [Signed Electron Comparison](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-signed-batch-comparison/report.md)

## Verification

The new two-install regression failed with four parses per installation before the source change and passed with one afterward. Both runs published both expected placeholder buttons. The focused suite passed 160 tests, with eight opt-in cases skipped. TypeScript passed. The first wider run used `/tmp` and failed the existing `/var` alias fixture precondition. The passing run used the macOS user temporary directory. The exact commands and results are in [comparison.json](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-manifest-reuse/comparison.json). The probe runs via staged Node `--input-type=module` from the repository root, with the source below supplied on standard input. [Probe](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-manifest-reuse/probe.mjs)
