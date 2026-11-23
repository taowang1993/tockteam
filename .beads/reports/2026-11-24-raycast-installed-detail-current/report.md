# Detail in the Installed Mac App

The signed TockLauncher build at a8a7f128 ran **Detail Compatibility Proof** from a private installation. The Mac loaded the same renderer bytes as the signed package. Both standalone Detail and the selected row’s Detail kept their Markdown and actions while loading. Each displayed a 4 CSS pixel indeterminate progress bar and removed it when the extension finished. [Installed app result](evidence/installed-detail.json)

| Layout | Markdown and actions | Metadata |
| --- | --- | --- |
| Standalone Detail | Two paragraphs inside one list item, preserved spaces in the inline-code text, a table and working actions | Red label text, decoded 16 × 16 icons with blue tint, blue tag |
| Selected row | Same paragraph and code checks, with its own Finish Loading action | Same label, tag and icon checks |

The first tag attempt failed as intended and recovered on retry. Changing rows retired the previous tag. The selected tag received one callback and the retired tag received zero. Back restored the previous Detail and its successful retry state. A 480 CSS pixel viewport kept the long code block scrollable. [Standalone screenshot](images/packaged-detail-standalone-metadata-artwork-dark.png) · [Selected row screenshot](images/packaged-detail-selected-metadata-artwork-dark.png)

The app quit normally and released its test extension. The outer monitor observed 189 processes and recorded zero remaining. The installed app, profile and temporary directory were removed. The four captures use a 1512 × 949 CSS pixel renderer at 2× in dark mode. [Cleanup](evidence/cleanup.json)

All 13 Detail subtasks had already closed. This installation supplied the remaining current-build check. The tracker now has 17 unfinished items across 10 families. Desktop observations cover 106 of 131 requirements and installed observations cover 99. Separate earlier checks cover image delivery, browser links and light appearance. Physical keyboard and spoken VoiceOver checks are still open. [Remaining items](evidence/remaining-items.json)

Three earlier attempts ended during setup or verification. The installer required its normal private cache directory. A five-minute timeout expired during startup. A subsequent check expected loading text in populated Markdown, which uses a progress bar. The final recorder measured the bar directly in both layouts. [Earlier timeout](evidence/short-timeout.json) · [Loading check](evidence/loading-expectation.json)
