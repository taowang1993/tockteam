# Raycast Picker Placement

The Form dropdown now uses the height of the visible options to choose where its list opens. Filtering a long list to one result moves it below the field when space allows. The arrow follows the list, and focus stays in the search field. The same renderer serves Form tag pickers and List and Grid filters.

## Fixed Issues

Two confirmed issues affected the shared picker renderer.

1. **Medium.** The picker used a fixed 320-pixel height to choose its position. Short lists could appear far from their fields, and an upward list still showed a downward arrow. The signed comparison captured the old behavior and the fixed behavior. [Old long list](screenshots/baseline-long-above.png), [fixed long list](screenshots/candidate-long-above.png), [fixed filtered list](screenshots/candidate-filtered-short-below.png)

2. **Low.** Resizing the window while a list was open threw a DOM exception during dismissal. The picker now closes, retains its value and keeps keyboard focus. [Original exception](evidence/tests/resize-red.tap), [passing regression tests](evidence/tests/all-picker-regressions.tap)

## Verification

Both signed renderers ran the same first-party command in headless Chromium at 1512 × 949 CSS pixels and 2× scale. In each run, selecting Short Choice B and then Long Choice 14 delivered exactly two field changes. The corrected list stayed four pixels from its field, both above and below. The screenshots use the default dark appearance. [Before](evidence/baseline.json), [after](evidence/candidate.json)

All 64 related Form, List, Grid and search dropdown tests and the project TypeScript check passed. The full source suite passed 7,577 of 7,626 cases with 49 skips and zero failures. The three held test files remain outside this count. [Failing and passing checks](evidence/source.json), [full suite](evidence/suite.json), [build](evidence/build.json), [signed package](evidence/package.json)

The first measurement used a form that left only 34 pixels below a field for a 46-pixel result. Its supervisor also caught a stale cleanup assertion for a directory the runner never created. All 8 observed processes exited. The corrected fixture leaves room for one result below the field. [Original observation](evidence/initial-observation.json), [process cleanup](evidence/initial-processes.json)

The two builds reproduced all 208 distribution files. Quick staging kept all 292,383 entries. The three changed files in the signed archive matched the build. Tailwind added 469 bytes to the stylesheet for its transform utility. The corrected build preview and the signed renderer produced the same panel measurements and arrow directions. [Archive readback](evidence/archive.json), [stylesheet comparison](evidence/css.json), [build preview](evidence/preview.json)

The source test process and the package process each exited successfully. Their supervisors exited with code 1 after finding temporary directories. Separate cleanup verified and removed 1,490 test entries and the two empty package directories. All 2,411 observed source-test processes and all 14 observed package processes exited. [Test receipt](evidence/suite.json), [package receipt](evidence/package.json)

The focused verification commands used the staged Node runtime in the project root.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-form-choice-picker-renderer.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-grid-accessory-renderer.test.ts tests/user-raycast-list-accessory-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

The comparison exercises a first-party command, the real worker and the JavaScript extracted from the signed package. A physical keyboard, spoken VoiceOver and the installed macOS acceptance session remain open.
