# Signed Mac Build for Search and Detail Updates

The local macOS arm64 build of TockLauncher 0.1.14 includes both Raycast compatibility fixes from `0ec1988e`. Search waits for an input method to commit its text. A loading Detail keeps its existing Markdown visible and shows an accessible progress bar. [Local Mac app](</Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/startup-search-browser.noindex-BTjXHS/picker-placement.noindex-ziCGxn/combined-signed-release.noindex-nHTH4W/package/runs/run-0AYnW4/output/mac-arm64/TockTeam Desktop.app>)

| Check | Result |
| --- | --- |
| Reproducible build | All 208 distribution files matched across two builds from the committed source. |
| Signed app | macOS verified the ad hoc signature with deep, strict verification. |
| Packaged contents | All 150 distribution files matched the new build. The JavaScript and CSS matched the files tested in Chromium. |
| Comparison with 39ccba43 | 146 of 150 distribution files were byte-identical. The launcher JavaScript, CSS, source map and the notice inventory changed. |
| Assets and licenses | All 66 registered assets passed. All 47 license files matched. The inventory records the source directory of this local build for 46 entries. |

The launcher source map retains the same 194 paths. Exactly two embedded source files changed, and both matched the committed source. The related suites passed 145 search tests and 177 Detail tests. TypeScript checked 1,636 project files. [Build and notice comparison](evidence/deployed-files-and-notices.json)

The first reproducible builds followed links to the shared dependencies, which changed module paths in the emitted JavaScript. Rebuilding with private copies restored the exact renderer tested in Chromium. The first packaging attempt mixed platform objects from two copies of electron-builder. A retry stopped on an existing staging directory. The successful run used one builder instance and a new private directory. All observed process groups retired. [Signing and archive verification](evidence/signature-and-archive.json)

The package is local and ad hoc signed. Installation, notarization and a normal app launch were outside this packaging check. The 15 selected commands were last run together on the earlier signed 39ccba43 build. [Machine-readable results](proof.json)
