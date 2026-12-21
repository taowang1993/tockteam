# Translate Keyboard and Display Review

December 22, 2026 · [Compare the Screenshots](review.html) · [Capture and Test Data](results.json)

**Three confirmed findings.** The local branch `codex/tocklauncher-dropdown-footer` contains the three fixes at `cba61551`. Its base is the [verified installation build](../2026-12-22-launcher-hosted/report.md) at `647dd3af`. The [source review](../2026-12-22-launcher-source/report.md) describes which command effects used test data.

## Findings

1. **Medium · Lost keyboard focus after a command failed.** A translation error disabled the active field and left focus on the document body. Keyboard users lost their place. In `src/trusted-raycast-renderer.ts`, `cba61551` moves focus to Back to Results when the previous control loses it. An earlier callback can no longer override the error state. Tests verified that focus elsewhere stays put. In both themes, pressing Return on Back to Results returned focus to search. [Before](before-bundled-translate-failure-dark.png) · [After](after-bundled-translate-failure-dark.png)
2. **Medium · Internal data displayed in Language Set.** When the supplied selection was missing from the available options, the field exposed its JSON value. In `src/user-raycast-renderer.ts`, `98767b13` keeps a known title or shows Selection Unavailable. The stored selection stays intact. A regression test verified that the field recovers its title when the option returns without firing a selection change. The C05 captures verified the label in both themes. [Before](before-C05-dark.png) · [After](after-C05-dark.png)
3. **Low · Empty outline beside the footer.** The Translate error page drew a small border where there were no actions. In `plugins/skins/src/client/tailwind.css`, `11dc9a54` hides the empty group. Both themes reported zero width for the empty group and a visible populated group on a successful translation. [Before](before-bundled-translate-failure-light.png) · [After](after-bundled-translate-failure-light.png)

## Screenshot Coverage

The comparison covers **153 states in two themes** on each revision. It uses the same Playwright browser, fixtures and gallery code from `c0046e1e` on both builds. Each capture is 3,024 × 1,898 pixels, from a 1,512 × 949 CSS viewport at 2×. Dark is the default and light is labeled separately. Both use the built-in theme with no active skin.

- 103 launcher states, 44 settings states, four dialogs and two brief confirmations produced 306 pairs. **300 were byte-identical.** The two Translate errors changed as expected. For each of the four UUID cases, the bounding rectangle of all changed pixels lay inside Generated UUIDs. The comparison includes those differences.
- A separate set of 16 pairs covered four bundled examples and four views from the controlled commands C04–07. Twelve were identical. Only C05 and the bundled translation error changed, each in both themes. The comparison page links to all eight original frames from those four pairs.
- The isolated renderer used recorded command views and test data. The page reported no runtime errors, broken images or requests outside the test routes. All tracked browser processes exited and the temporary directories were removed. The comparison page also passed checks for theme changes, keyboard selection, centered hover controls, full-size links and narrow screens.

## Local Verification

Each regression failed before its fix and passed afterward. The ten focused files passed 241 tests. Type checking and the build passed. The local root suite passed **7,892** tests with **49** skips, zero failures and zero cancellations. Counts overlap. Run these commands in a prepared snapshot of `cba61551` with Node 24.

```sh
node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=^an absent collection choice|^owned browser components' tests/user-raycast-search-dropdown-renderer.test.ts tests/tailwind.test.ts
node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=^a terminal command error' tests/trusted-raycast-keyboard.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-search-dropdown-renderer.test.ts tests/tailwind.test.ts tests/trusted-raycast-keyboard.test.ts tests/launcher-renderer-build.test.ts tests/trusted-raycast-renderer.test.ts tests/user-raycast-dropdown-images-renderer.test.ts tests/user-raycast-form-choice-picker-renderer.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-action-panel-renderer.test.ts tests/launcher-renderer-contract.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/build.mjs
node scripts/ci-root-tests.mjs
```

## Verification Limits

The UI branch has local checks only. GitHub CI and all 27 installation results apply to `647dd3af`. A release containing the UI changes needs its own verification. No signed desktop app, native speech, physical keyboard or service account participated in these browser checks.
