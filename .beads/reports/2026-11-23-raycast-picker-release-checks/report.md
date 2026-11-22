# Raycast Release Checks for the Picker Fix

The source used for signed Mac build `39ccba43` passed **7,613 of 7,626 distinct tests**. Thirteen cases remain skipped, with three held files outside the count. The default run passed 7,577 tests. Each of the 36 additional passes matches one default skip by test title and source file. [Case names and results](evidence/verified-coverage.json)

| Cases | What Ran |
| ---: | --- |
| 27 | A first-party extension exercised searchable dropdowns, launch appearance, command arguments and Open With. [Test output](evidence/cohort.tap.gz) |
| 4 | Tests checked local reference files, browser-test cleanup, the extension host’s idle lifetime and the archived extension and notices. [Test output](evidence/local.tap.gz) |
| 5 | First-party macOS tests measured menu image pixels, SVG curves and strokes, and text drawing offscreen. [Test output](evidence/artwork.tap.gz) |

The test checkout `9c7c8add` adds the picker report and its documentation to the product source. All 92 observed test processes exited. The cohort test process passed and its supervisor reported 23 remaining temporary entries. A separate cleanup removed the 1,593 entries under that test root. [Cleanup record](evidence/cohort-cleanup.json)

The first artwork preflight found absolute paths where the runner expected repository-relative paths and stopped before starting a test. The corrected inventory matched all five source files in the default run. [Original preflight](evidence/artwork-preflight.json)

Both builds reproduced 208 files and staging preserved 292,383 entries. The signed macOS arm64 package passed its signature, 66 asset and notice checks. The three changed archive members matched the build. Physical keyboard and VoiceOver, native delivery and the installed-app checks remain open. [Signed package and renderer comparison](../2026-11-23-raycast-picker-placement/report.md)
