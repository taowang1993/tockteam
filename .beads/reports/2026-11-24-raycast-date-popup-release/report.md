# Signed Mac Build for Date Picker Placement

TockLauncher 0.1.14 for Apple silicon includes the date-picker placement fix at `a8a7f128`. The two production builds matched across all 208 output files. macOS verified the ad hoc signature, and all 150 distribution files in the signed app matched the production build. [Archive verification](evidence/signed-archive.json)

The launcher JavaScript and source map contain the four changed renderer files. The third changed distribution file records the new build location for 46 notices. All 47 license texts matched the preceding signed app. [Build comparison](evidence/reproducible-build.json)

The four new placement tests passed in the broader run, alongside the existing search navigation and composition regressions. The date and picker checks had already passed 147 related tests and TypeScript. [Regression results](evidence/default-results.json)

The default source run selected 1,084 of 1,087 test files. It recorded 7,604 passes, 3 failures and 49 skips. Three test files remained held. The historical-worker and image-gallery checks passed in the original checkout against matching inputs. The file-mode check passed in a temporary directory owned by the user’s primary group. Across the recorded runs, 7,607 distinct tests passed, 0 failed and 49 were skipped. [Default output](evidence/default.tap.gz) · [Rechecks and counts](proof.json)

The browser check for Detail and legacy Open already delivered both local pages. The previous signed revision, `c0dd8e5f`, passed all 15 installed-command checks. Physical keyboard use, spoken VoiceOver and the native macOS date popover remain open. The tracker has 18 unfinished items across 11 families.
