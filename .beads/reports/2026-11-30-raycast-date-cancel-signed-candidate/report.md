# Signed Mac Date Picker Candidate

The macOS arm64 build at ca191eed includes the date picker Cancel fix. Two builds matched across 208 files. The ad hoc app passed deep, strict signature verification. The archive contains 150 expected build files, including 66 launcher assets, and 51 notice files including the package license and root notices. The two declared URL schemes are tockteam and tocktutor. [Package Readback](evidence/package.json) · [Build Results](evidence/build.json)

## Signed Date Picker Check

Headless Chromium ran the exact signed renderer and extension worker. Cancel discarded the typed draft and returned focus to **Pick Action Date**. Midnight and 10 a.m. each reached the extension as a timed value. The two browser scratch directories were removed after all eight observed processes retired. [Date Picker Result](evidence/signed-headless.json)

## Source Verification

The default run and targeted rechecks account for 7,659 passes, 11 skips and three held files. In the first archive run, 110 failures shared a missing cache directory, one fixture read incomplete JSON, and two cases depended on checkout paths. All 251 tests in the affected files passed with the cache present. The two checkout cases passed against 120 checked inputs. The 38 additional passes replace matching skips.

The Kaomoji trace shows Back publishing a newer list before the reopen request reached the worker. The test in a4e2ceb0 retries once with the current action after the stale refusal and requires a successful reopen. The corrected check passed twice. [Source Test Results](evidence/source.json)

The timed iPad choice, installed acceptance on this candidate, normal release signing identity, and coordinated final acceptance remain pending.
