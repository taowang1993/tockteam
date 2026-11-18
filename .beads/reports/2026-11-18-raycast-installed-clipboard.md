# Installed Owned Clipboard Copy and Clear

## Scope

This is a finite **PARTIAL** installed-tier result for eight fixed clipboard actions in one private installed application copy and one original command session. The accepted run passed all eight Main action/status/readback cases with successful native request acknowledgements and SDK outcomes. It does not complete the clipboard family or the broader compatibility goal.

The fixed scene is `owned-clipboard-proof/show` (`Show Clipboard Proof`), digest `607018cca62a997cee05eb8c79dfa3716ed1cc6b956574882b34a696b3f4d8d0`. The sequence covered current and legacy copy actions, number normalization, rich text, owned text and image file copies, clear, and final text. Each of the eight requests matched its expected fixture; each reply and SDK child outcome succeeded in the same session. Main's provider-derived SDK readback/status checks passed. The final expected text is `TockLauncher Clipboard Check Complete`.

The approved effect replaced clipboard contents with test data, cleared them, and finished with the known test text. Original clipboard contents were not preserved, and no clipboard backup/restore was performed. The consumed approval was call `814664`; the raw run also records the required approval flag as supplied, while its own `approvalReceiptVerified` field is false.

## Results

| Case | Result |
| --- | --- |
| Current `Action.CopyToClipboard` | `Current Action Copy Succeeded`; request `native-1` and outcome succeeded |
| Legacy `CopyToClipboardAction` | `Legacy Action Copy Succeeded`; request `native-2` and outcome succeeded |
| Direct number copy | `42` case passed; request `native-3` and outcome succeeded |
| Rich text | `Rich Text Copy Succeeded`; request `native-4` and outcome succeeded |
| Owned text file | `Owned Text File Copy Succeeded`; exact session asset path used; request `native-5` succeeded |
| Owned image file | `Owned Image File Copy Succeeded`; exact session asset path used; request `native-6` succeeded |
| Clear | `Clipboard Clear Succeeded`; request `native-7` and outcome succeeded |
| Final text | `Final Text Copy Succeeded`; request `native-8` and outcome succeeded |

The launcher status ended at `TockLauncher Clipboard Check Complete`. The two raw launcher captures are `owned-clipboard-ready-dark.png` (592,910 bytes, SHA-256 `1b5bd0932881efc19c551e8226db042b01c61470a66147127d9e7bacd9966396`) and `owned-clipboard-completed-dark.png` (596,879 bytes, SHA-256 `e4c26c91b2075db3e72ea7cf17b213e4be116ae063ee97edf9cd262d85f983cb`). They use dark appearance, no skin, and emulated 1512 × 949 CSS pixels at 2× scale. They show the launcher state, not an independent view of clipboard contents.

The raw record explicitly has no recorded clipboard values or read values, no independent OS clipboard observation, and no image pixel proof. The successful readback checks are derived from the app's clipboard provider flow. Treat them as Main/SDK behavior evidence, not an independent pasteboard observer or pixel-level image verification.

## Package and Cleanup

The run used a single temporary private Applications copy, not a system installation. Source revision was `d97f3fab00f590402f7e2ad0f60732bbb811974c`; the package receipt reports Main at that revision, SDK API revision `9cd4a8013388cc81600b4acf0247649bda323738`, native revision `a604b6ab000bc4bc0d8ad303dac5d6a47b7c959a`, and retained frontend revision `81ae4068533e5a7349992082aec58ed5798c9bb2`. The package signature verified, but the whole app was not built from current source and no full product build is claimed.

The app exited normally with code 0 and null signal. The temporary app and backup copies were removed; all 1,374 isolated profile entries were preserved. Root reports all 42 observed actors retired. Remaining-owned, unowned-group, unowned-marker, and protected-change arrays were empty; SecurityAgent did not appear. Source bundle, ASAR and native payload were unchanged; all recorded source-preservation flags passed.

Raw runtime receipt: `/Users/taowang/projects/tockteam/.cache/raycast-installed-proof.noindex-b35Jax/transition.noindex/result.json` (43,182 bytes, SHA-256 `5fc95831f15d124640507736d5fc96d7ba2b19926ecaa0f4bebe220ca56a4b4f`). Package receipt: `/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-C2hoNN/result.json` (SHA-256 `b0d7cfde87c0d06f32d714202febe04f0b40321a32b619a81a71e9c288b6f89a`).

## Limits and Prior Attempts

This is positive coverage of the fixed scene and one current Main route. It does not prove independent OS clipboard contents, image pixels, permission-denial behavior, paste, selected-text or Finder-selection APIs, all formats, or overall goal completion. The run retains an unattributed `desktop:tocktutor-dispatch-next` sender-unavailable warning; empty error and failed-request arrays do not establish clean application output.

Earlier attempt `88163` remains an inert setup failure before app start. Attempt `11937` remains a failure at rich-text marker verification; its first three statuses/native-copy waits are partial evidence only. Neither is promoted to a pass. The raw records remain unchanged; only the two allowlisted captures accompany this derived publication.

See [2026-11-18-raycast-installed-clipboard/proof.json](2026-11-18-raycast-installed-clipboard/proof.json) for the pinned raw/package receipts, eight request outcomes, captures, cleanup, approval, and limitations.

## Proof Fix and Verification

The failed rich-text proof checked a raw macOS pasteboard marker through Electron’s standard available-format list. The corrected proof uses `clipboard.has('org.nspasteboard.ConcealedType')`, while preserving exact text/HTML comparisons and all session, action, frame, catalog and fixture guards. The distinct standard-format and raw-format paths are confirmed in [Electron 42.3.0](https://raw.githubusercontent.com/electron/electron/v42.3.0/shell/common/api/electron_api_clipboard.cc) and [Chromium 148.0.7778.180](https://github.com/chromium/chromium/blob/148.0.7778.180/ui/base/clipboard/clipboard_mac.mm). No change to the public native clipboard writer or HTML normalization was required.

A regression first failed with the old predicate; the corrected Main passed all 19 affected checks and full no-emit compilation. Root freshly rechecked the 23 launch pins and 1,567 compile-source pins after the original native run. Root visually reviewed both screenshots. Independent source, admission and actual-evidence reviews applied the simplification, security and performance references and found zero remaining findings. The accepted native invocation is the original consumed workflow 99116 (exit 0, final chunk 8cd579); it was not replayed for publication.

![Clipboard Check Completed](2026-11-18-raycast-installed-clipboard/owned-clipboard-completed-dark.png)
