# TockLauncher on macOS

December 22, 2026 · Local revision `14e3a27e` · Apple silicon · [Results](checks.json) · [Offline Verification](verify.py)

**The local Mac installation passed all 12 checks. All 15 command checks produced their expected outcomes with controlled inputs.** The build uses an ad hoc signature for local tests. It has no notarization or public distribution approval.

## What Changed

One defect in the installed test was confirmed and fixed in `14e3a27e`.

1. **Medium · The test could accept an old search result.** In [the packaged test](../../../scripts/launcher-packaged-smoke.mjs), a matching row could already exist when the test entered **Base64 Conversion**. The previous check could pass before the new search finished. The test could also proceed while indexing was still in progress. The revised test waits for indexing, types once and checks for a visible match, the expected query and a newer result revision. It reports those conditions without logging field contents. Both [regression tests](../../../tests/launcher-packaged.test.ts) failed against the original search sequence extracted unchanged and passed after the fix.

The first signed run on `88786886` timed out waiting for the row. Its report recorded only `false`. A separate Desktop run with the same 208 distribution files showed the selected row after 95 ms. The timeout did not identify the underlying cause. The new run exercises the same launcher code with the revised test. The [Desktop review](../2026-12-22-launcher-desktop/review.html) shows the quit, search and theme changes.

## Results

- **Source** · The full local suite passed 7,901 tests across 1,109 files. It skipped 49 and failed none. The same 49 tests were skipped in the [source review](../2026-12-22-launcher-recheck/report.md), where 38 passed in separate runs. Separate packaging tests passed 64 and skipped the unsupported-host case. TypeScript passed.
- **Installation** · The test verified 66 assets and the packaged notices. It opened and closed **Base64 Conversion Tool**, exercised the bundled tool, changed and restored a search setting, and confirmed a second launch kept one app process. The setting survived reinstallation. The rollback check recovered from the expected validation failure. Five deliberately invalid reports were rejected in isolation.
- **Controlled commands** · Can I Use displayed 14 browser rows. Google Translate kept the French language set after restart. Disabled Kaomoji Search returned to setup. The Brew menu ran one sample service action and closed. The saved color matched the sample before the clipboard request was refused. A documented refusal counts only where that was the expected outcome. The three sign-in commands confirmed that provider registration remains unavailable.
- **Retry** · The first bundled attempt stopped before Desktop launched. A second test helper expected the old archive. The retry used the new archive hash after checking the unchanged browser and clipboard restrictions, all three command programs and their dependency files. No app code or permissions changed for the retry.
- **Cleanup** · The installation test removed its app, profile and build directory. The command series removed all five temporary copies, including the one stopped before launch. No test process remained.

All five command sessions ran in the background. The launch records confirm the mock keychain flag came first and the temporary profile was specified. The last process sample retained the command line in three sessions. In the other two, I matched the launch checks to the recorded process IDs and parent groups. No window held focus at the start or end checkpoints. During use there were no page or console errors. Each session logged one `ERR_INCOMPLETE_CHUNKED_ENCODING` during shutdown. The installed test permits that message only during shutdown.

## Screenshots

The screenshots come from the installed app on an extended display, with Dark appearance and no active skin. The 1512 × 949 viewport at 2× gives 3024 × 1898 pixels. Each link refers to the exact bytes from the new run. Identical images reuse the earlier file.

- C01 · [Can I Use](../2026-12-22-launcher-commands/packaged-bundled-can-i-use.png)
- C02 · [Google Translate](packaged-bundled-google-translate.png)
- C03 · [Kaomoji Search](packaged-bundled-kaomoji.png)
- C04 · [Chrome Tabs](../2026-12-22-launcher-commands/reviewed-google-chrome.png) · [Action](../2026-12-22-launcher-commands/action-google-chrome.png)
- C05 · [Translate](../2026-12-22-launcher-commands/reviewed-google-translate.png) · [Action](../2026-12-22-launcher-commands/action-google-translate.png)
- C06 · [Kill Process](../2026-12-22-launcher-commands/reviewed-kill-process.png) · [Action](../2026-12-22-launcher-commands/action-kill-process.png)
- C07 · [VS Code Recent Projects](../2026-12-22-launcher-commands/reviewed-visual-studio-code-recent-projects.png) · [Action](../2026-12-22-launcher-commands/action-visual-studio-code-recent-projects.png)

I inspected all 11 screenshots. Nine matched the [previous run](../2026-12-22-launcher-commands/report.md) byte for byte. Google Translate differed in 54 pixels and Kaomoji Search in 55, out of 5,739,552 pixels each. The largest difference was one level on a 0–255 channel. Both had identical text and no visible layout changes. I found no overlapping controls or clipped rows. The command outcomes were unchanged.

Both **Search Recent Projects** views show “Failed to fetch latest data” and “Application lookup is no longer current” below **Fixture Project**. This isolated profile blocks live application discovery. **Translate** shows “Selection Unavailable” alongside the sample translation. These screenshots verify the sample views and expected restrictions. Live application lookup and reading the user's current selection remain outside these tests.

## Remaining Work

**29 of the [72 entries](../2026-12-21-raycast-acceptance-review/review.json) still need a refresh, remain open or were skipped.** Nine of the original 13 tracker items remain open. These are two ways of counting the same work.

- **15 installation records need a refresh.** Seven on Windows (I13–19) and eight on Linux (I20–27) still refer to `2b940000`, the revision that passed [hosted CI](https://github.com/taowang1993/tockteam/actions/runs/50950095323) and [installation checks](https://github.com/taowang1993/tockteam/actions/runs/50957292958). Only the Mac has a new local record here. The hosted catalog is unchanged.
- **14 entries remain open or skipped.** Nine physical keyboard checks (H09–17) are paused. The operator skipped the **Session Toast** VoiceOver announcement (H08). The Linear investigation needs the original September 30 log (X01), and sign-in support retains its provider restriction (X02). The [Google Translate file list](../2026-12-22-launcher-package/report.md) still needs correction and review (R04). Final release review (R06) remains open.

**58 entries have evidence within their original scope** when the previous 15 platform records are included. That total combines different builds. The [earlier Mac results](../2026-12-21-raycast-mac-verification/report.md) cover H01–07 and A01–05. The [Desktop](../2026-12-22-launcher-desktop/report.md) and [source](../2026-12-22-launcher-recheck/report.md) reviews cover the same launcher code (R01–03 and R05). This run covers I01–12 and C01–15. All 208 distribution files matched across the Desktop build and both fresh Mac packages.

## Recheck the Results

The raw installation record is retained separately because it contains temporary local paths. The saved results include its SHA-256 digest. From the repository root, verify the local report, source references and linked screenshots with

```sh
python3 -IB .beads/reports/2026-12-22-launcher-mac/verify.py
```

The search regression, full source suite and TypeScript check ran with

```sh
node --test --test-reporter=tap '--test-name-pattern=packaged Base64 search' tests/launcher-packaged.test.ts
node scripts/ci-root-tests.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
```

See [the result record](checks.json) for the other source commands and test counts. The signed install used `node scripts/launcher-installed-smoke.mjs --tockteam-launcher-installed-smoke` in a separate build directory with a temporary profile.
