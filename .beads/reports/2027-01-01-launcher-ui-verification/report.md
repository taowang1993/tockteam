# TockLauncher Verification on January 1, 2027

**Five of seven UI findings have fixes verified locally at `5ab381da`.** The other two concern the design of Actions. Both remain proposals. The last live Linear action passed in the earlier signed app. No Linear account was used for this review.

[Compare before and after](index.html) · [Original audit](../2027-01-01-launcher-ui-audit/report.md) · [Reference gallery](../../../.agents/uiux/tocklauncher/tocklauncher.html) · [Measurements and exact commands](evidence.json)

## Confirmed Findings

**7 total · 2 high, 4 medium and 1 low.** These numbers follow the original audit. The comparison viewer uses local sample data. Its Full Frame links open the complete captures.

1. **High · Return Could Run the Previous Result.** In [launcher.ts](../../../src/launcher.ts), typing a different query left the old result active. The launcher now clears its command targets before waiting for a reply. Keyboard and pointer checks blocked the old target. Once the new result arrived, a fresh Return ran the intended command. [See the pending state.](index.html#search/dark)

2. **High · Actions Could Lose Focus or Change Targets.** In [launcher.ts](../../../src/launcher.ts), a reply could replace a menu opened during search. A new query now invalidates the old menu. Replacing text with itself still requests a refresh and keeps focus on an open menu. Both cases passed in light and dark mode. A host that expires an action during a refresh can still reject Return. No substitute command ran. [Compare Actions.](index.html#actions/dark)

3. **Medium · Extension Search Missed the First Letter.** In [user-raycast-renderer.ts](../../../src/user-raycast-renderer.ts), Back to Search kept focus in a searchable collection. The initial ready event now focuses the search field when focus is still on that button. Ten sequences covering lists, grids, detail, loading and empty states accepted the first letter. Later updates preserved the user’s choice of control. [Inspect the focus rings.](index.html#focus/dark)

4. **Medium · Shortcut Hints Were Hard to Read.** In [tailwind.css](../../../plugins/skins/src/client/tailwind.css), shortcuts, supporting text and search hints could blend into their backgrounds. The new colors are scoped to the default launcher. All 30 samples reached 4.5 to 1, including the nine that previously fell short. The selected shortcut in light mode went from 3.08 to 4.77. [Compare shortcut hints](index.html#hints/light) or [the Actions filter](index.html#filter/dark).

5. **Medium · Action Search Depends on Where You Start.** The root menu in [launcher.ts](../../../src/launcher.ts) has no filter. The panel in [user-raycast-renderer.ts](../../../src/user-raycast-renderer.ts) places its filter below the actions. This changes where typing works. The [shared searchable panel](../2027-01-01-launcher-ui-audit/index.html#proposal) remains a proposal. The existing interaction is unchanged.

6. **Medium · Repeated Row Buttons Compete With Results.** In [user-raycast-renderer.ts](../../../src/user-raycast-renderer.ts), inline actions leave less room for titles and details. The [selected-row proposal](../2027-01-01-launcher-ui-audit/index.html#proposal) shows an alternative. Moving the buttons would change pointer and keyboard access, so the shipped controls remain in place.

7. **Low · A Warning Used an Internal Provider Name.** In [launcher-extension-settings.ts](../../../src/launcher-extension-settings.ts) and [launcher.ts](../../../src/launcher.ts), a failed provider could be difficult to locate in Settings. The warning now uses the localized Settings label. The English and Chinese tests passed. [Compare the warning.](index.html#labels/dark)

## What the Checks Establish

- **Keyboard and pointer.** The browser runs covered 12 delayed-query cases, 8 identical-text cases, 20 refresh and composition cases, 20 pointer and composition cases, and 70 steps in searchable extensions. A test host supplied the results. The comparisons do not measure real search-provider latency.
- **Appearance.** At a 1,512 × 949 viewport and 2× scale, the 306 frames kept the measured control positions from `113339b2`. Settings, alerts and the status overlay matched pixel for pixel. In 918 comparisons across Navy, Jade and Ember, all 11,082 sampled controls kept their colors and bounds. The contrast check covers the sampled text in the default appearance.
- **Packaged renderer.** A fresh ad hoc Mac build passed strict signature, 66-asset and notice checks. All 150 packaged distribution files matched the clean build. Six additional web client scripts and their six maps resolved dependencies through the separate TockTutor installation. These 12 files fall outside the Desktop packaging rules. The packaged runtime changes were `launcher.js`, `launcher.css` and `splash.html`.
- **Archive replay.** Chromium loaded the launcher HTML, CSS and JavaScript extracted from that Mac archive with a simulated host. All 206 launcher states matched the source replay for content, focus and layout. Exactly 202 screenshots matched byte for byte. Every differing pixel in the other four was inside the generated UUID field. The browser and temporary app were removed.
- **Tests.** The clean local run reported 8,040 passes, 53 skips and zero failures. The skip names match the earlier run. Separate runs passed all 359 focused tests, 135 launcher tests, 77 installation contract tests and 77 offline Linear tests. These groups overlap. TypeScript, package feasibility and the version check passed.
- **Compatibility.** All 250 named tests passed. The full run supplied 237 names and four supplemental files supplied 13. The historical verifier matched 725 archived references, 131 clauses and 510 citations. Of those citations, 416 stayed in place, 90 moved and four needed review. Sixteen negative tests passed. The [15 historical commands](../2026-12-27-launcher-coverage/observations.json) retained the same identifiers, package digests and measured outcomes in the two signed reviews. Some outcomes deliberately document a refused action.

## Sustained Keyboard Checks

**All 962 rounds passed.** Each round started a delayed search, pressed Return, ⌘K or ⌘1, then replaced the query. No command ran while results were pending. When the old request finished, the new selection remained intact. The test then moved to the last result, opened and dismissed Actions, and wrapped back to the first result.

The [session record](keyboard.json) covers two four-hour runs with a simulated host in Chromium. Dark mode ran at `b8e7e49c` and light mode at `5ab381da`. Together they issued 1,924 queries and deliberately failed 240 delayed requests. Both runs discarded every superseded reply. These checks exercise keyboard behavior without measuring live providers or native Mac events.

## What Remains Unverified

**A fresh installation run is required for the changed code.** The [six CI jobs](https://github.com/taowang1993/tockteam/actions/runs/52976531972) and [27 installation checks](https://github.com/taowang1993/tockteam/actions/runs/52976557672) passed on `5af17fc0`. Those installation records cover 12 Mac, 7 Windows and 8 Linux checks. Both local evidence checks now reject the old records because four runtime source files changed. No records were relabeled. The updated Mac app was inspected without launching it. Fresh native-window verification remains open.

The [Linear record](../2026-12-31-launcher-release-verification/report.md) separates the nine read-only views, five sample actions, four live writes and the [final two-reminder update](../2026-12-31-launcher-release-verification/linear-reminder-result.json). **Mark All as Read passed.** The final account read confirmed access had ended. Two earlier sessions lacked automatic sign-out confirmation. The owner found the app absent in both cases. Those results do not establish unrestricted compatibility with every upstream extension.

The prior review recorded clauses 128 and 129 for its own build. Release approval under clause 130 is still withheld. No release was tagged or published.

## Verification Commands

Run the offline verification from the repository root. It checks the saved evidence, history and viewer assets without a sign-in.

```sh
python3 -IB .beads/reports/2027-01-01-launcher-ui-verification/verify.py
```

The clean test run used an isolated project export, prepared dependencies and the project Node runtime. The [command record](evidence.json) includes the supplemental invocations. The Linear suite used the reviewed local SDK output and fake data. The focused suite, full run and TypeScript commands were

```sh
.stage/node-runtime/bin/node --test --test-concurrency=2 --test-reporter=tap tests/launcher-actions.test.ts tests/launcher-ipc.test.ts tests/launcher-renderer-invocation.test.ts tests/launcher-renderer-contract.test.ts tests/launcher-renderer-build.test.ts tests/launcher-root-refresh-renderer.test.ts tests/launcher-refresh-now-renderer.test.ts tests/launcher-installed-command-renderer.test.ts tests/launcher-result-images-renderer.test.ts tests/launcher-command-inputs.test.ts tests/launcher-command-input.test.ts tests/user-raycast-renderer.test.ts tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-argument-renderer.test.ts tests/launcher-control-styles.test.ts tests/launcher-theme.test.ts tests/user-raycast-list-accessory-renderer.test.ts tests/user-raycast-grid-accessory-renderer.test.ts tests/launcher-extension-settings.test.ts tests/launcher-settings-i18n.test.ts
.stage/node-runtime/bin/node scripts/ci-root-tests.mjs
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
