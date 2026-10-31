# Ownership Build Post-Run Review

## Scope and review lenses

Read-only review of the saved before/build/after receipts, current output delta, static-admission script/result, and generated source-map module lists for HEAD `f71f447db6f397723c7f97917be4acb942a5b53f`. Applied all three requested review references: simplification, security/hardening, and performance. No tests, build, application, native module, extension command, or process/PID query was run.

## Result

**Confirmed blockers: 0.** The current run evidence is internally consistent for the CPU build and static-artifact scope.

The owner directory is `.cache/raycast-controls-build.noindex-WcwAH4`, mode `0700`, UID 501, device `16777234`, inode `520404743`; `owner.json` is mode `0600`, UID 501, inode `520404744`. The saved owner and all phase receipts bind to HEAD `f71f447d`. The repository is clean at that HEAD.

| Phase | Observed children | Exit | Cleanup, HOME, terminal inspection | Unresolved / failures |
|---|---:|---:|---|---|
| before | 1 | 0 | all passed | none |
| build | 15 | 0 | all passed | none |
| after | 1 | 0 | all passed | none |

Each receipt has `childClosed`, `childTerminal`, `cleanupPassed`, `processCleanupPassed`, `finalCensusPassed`, `homePreserved`, and `terminalInspectionPassed` true; empty `failures`, `unresolvedOwnership`, `remainingOwned`, `unownedGroupMatches`, and `unownedMarkerMatches`. Total observed children: 17. No retired identifiers were queried.

Receipt pins: `owner.json` SHA-256 `047bf35763f6e0054d3caefd0bab2dfdac94d9116ab1f08c1868e9413940035e`; `before-result.json` `f3f561026bf2000e8637ac1e4b8ba7d5bde13fde815353bb1cf779e7dbe1f5ef`; `build-result.json` `d11a5898921d2f64c59042da285dccf55b5628101170fbda90acd776f2f4e376`; `after-result.json` `863d535958f497090c7a94d4e5661fd02ccfd9b9246149b2d88d17bde2013215`. The saved before/after inventory hashes are `b2dab108d189d82f7d7cbf027fb4a99df79c34b3b0caf0f10e40df0c0d804244` and `8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943`.

Before and after inventories both report 3,109 frozen inputs, 225 dist entries / 207 files, 292,383 staged entries, and the unchanged staged Node SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The generated-output delta has exactly four changed files and no additions/removals:

- `dist/main.js`: +13,934 bytes; SHA-256 `b46875e5c55c857d5f7e4f16eda0fa8acdb1f5a2099c957fadcc292eb37a7061`.
- `dist/main.js.map`: +25,725 bytes; SHA-256 `abe58fc65f3506543933e73c67891bf4891f6c33c3819964c1c62db6af257165`.
- `dist/plugins/trusted-raycast/runtime.js`: +9,177 bytes; SHA-256 `64c411ba34bfa0cc0bca638c4b2056a300c6c490c07e1e86d19466ba21ccab1c`.
- `dist/plugins/trusted-raycast/runtime.js.map`: +18,820 bytes; SHA-256 `1bb27ee3aecb629f834f36e331a3138a8df7f250a0b4e35a124155d747b7991b`.

The changed source maps include `scripts/trusted-raycast-process.mjs` and `src/user-raycast-process.ts`; the main bundle map also includes the expected manager, build-tools, Git-source, application-helper, and clipboard-preparer modules. This is consistent with the shared ownership-cleanup integration. The current build did not change the three extension bundles or native outputs.

## Static artifact admission

The pinned post-build checker (`ownership-postbuild-static-admission.mjs`, SHA-256 `48bcdbf2c250be4d014629e0bed2660a2fa387772ce37127aece82a9cc0afdd4`) binds its work to the private owner directory and owner-file device/inode/UID/mode, canonical path, owner bytes, HEAD, and its own source hash. It reads fixed-size-bounded regular files, checks the exact five-file bundle inventory for each of three extensions, validates the build identity and each file's size/hash, and guards each bundle directory identity before and after reads. It compares all 15 pins with both the prior admitted identity and the saved before/after inventory. The saved result reports all three admissions passed and `extensionCodeExecuted: false`.

The saved static-admission log SHA-256 is `244de781d07979197b59739c141c214c280a19eefe33ed379f830846c8ee2e55`; the result SHA-256 is `b9dc2997307d07dc43fddaa132f1a8c86b132875f66c2147e4d5b93f69438bd6`. No extension code was executed.

## Limits and evidence handling

This establishes one successful CPU build and static bytes only. It does not establish runtime performance, extension-command behavior, native-addon loading, GUI/screenshots, installed-package behavior, or full product acceptance. The current snapshot pack is 323,034 bytes, SHA-256 `2facf87c293fb2f6c1ef5193366a413d0f6295ef813459bc93c9d2f083af8e1a`; I checked its file hash/size but did not independently unpack or replay it in this review.

The existing `.beads/reports/2026-10-31-raycast-controls-mac-build/report.md` is historical evidence for the earlier `39545c7a` build. It reports different output changes and 16 observed children, so it must not be presented as the current `f71f447d` run. The current output delta is `ownership-build-output-delta.json`, SHA-256 `56201b49f83c0f22d431f1def0f72d314caecdcb6e6570354c3ac3d7e244fd2e`.

Performance review found no measured regression or improvement: this run reports file-size changes only. No runtime-latency claim is supported.
