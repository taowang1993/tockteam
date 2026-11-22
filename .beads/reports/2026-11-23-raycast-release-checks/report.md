# Raycast Compatibility Release Checks

Across the default suite and three opt-in runs, **7,609 of 7,622 distinct tests passed** on the source used for the signed macOS app `49ddfb4d`. Thirteen tests remain skipped. The runs recorded zero failures. The default suite selected 1,084 of 1,087 files. Three held files remain outside these totals. [Case names, results and exclusions](evidence/verified-coverage.json)

## Additional Cases

| Cases | What Ran |
| ---: | --- |
| 27 | A first-party extension checked launch-time appearance, launch arguments, Open With selection and searchable dropdowns through the runtime. [Test output](evidence/cohort.tap.gz) |
| 4 | Local research file hashes, Playwright cleanup, activation lifetime and the archived package source and notices. [Test output](evidence/local.tap.gz) |
| 5 | On macOS, first-party fixtures exercised menu image pixels, SVG arcs, CoreGraphics geometry and fill coverage, and text drawing. The checks ran offscreen. [Test output](evidence/artwork.tap.gz) |

The default run recorded 7,573 passes and 49 skips. Every additional pass matched one skipped case by its unique name and exact test file. All 89 observed processes exited. The 27-case test process passed. Its supervisor exited with code 1 because 23 fixture directories remained, and a separate verified cleanup removed all 1,593 entries in that temporary root. The other two runs removed their own temporary roots. [Cleanup record](evidence/cohort-cleanup.json) The supplemental checkout differs from the signed source only in published reports. [Default suite](../2026-11-23-raycast-live-appearance/evidence/full-source.json)

## Build and macOS Package

Two builds produced the same 208 distribution files. Quick staging preserved all 292,383 entries. The arm64 macOS 0.1.14 package passed deep signature verification, the 66 asset checks and the notice checks. The launcher JavaScript and its source map in the signed archive matched their build hashes. These checks read the package on disk. The current installed-app smoke, physical keyboard and VoiceOver observations, and native delivery checks remain open. [Reproducible build](../2026-11-23-raycast-live-appearance/evidence/reproducible-build.json), [package and notices](../2026-11-23-raycast-live-appearance/evidence/signed-mac-package.json), [archive readback](../2026-11-23-raycast-live-appearance/evidence/archive-readback.json)
