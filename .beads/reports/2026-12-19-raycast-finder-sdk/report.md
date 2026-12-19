# Live Finder Selection Through the Public SDK

December 19, 2026 · `tockteam-qwzg.8.34` · `35727983`

**Both selections matched in one TockLauncher session.** The first read returned all 24 sample files. After the launcher reopened, the second read returned only files 01–04. Neither result contained extra, missing or duplicate paths. There were **zero new confirmed product findings**.

| Finder Selection | SDK Response | Action to Visible Result |
| --- | ---: | ---: |
| 24 files | 4.224 s | 4.233 s |
| 4 files after reopening | 3.671 s | 3.709 s |

## What Ran

The temporary **Check Finder Selection** command called `getSelectedFinderItems()` from `@raycast/api` once per **Check Selection** action. The extension compared the paths with the expected set, regardless of order. The test also checked the count shown in **Selection Matched**. TockTeam Desktop and Finder kept the same process IDs throughout. Each action started its own native helper.

The fresh ad hoc signed build matched the earlier application bundle byte for byte, including the [Finder timing fix](../2026-12-19-raycast-finder-budget/report.md). This check covered one Mac with existing Finder access. Release signing, notarization and a new permission grant remain outside its scope.

## Visual Evidence

I reviewed ten screenshots covering Finder, the selected command, the Actions menu, **Reading Selection** and **Selection Matched** for each read. Finder was scrolled to the bottom for the larger selection. Its accessibility data confirmed 24 selected rows. After reopening, the image showed only rows 01–04 highlighted and the reported count was four.

All eight launcher captures used `dist/launcher.html` at 1512 × 949 CSS pixels and 2× scale, producing 3024 × 1898 pixels. The launcher was visible and focused, with the dark theme, no skin and no recorded renderer errors.

## Earlier Attempts and Cleanup

At `8f08822b`, the separate launches matched four files in 3.770 seconds and 24 files in 4.024 seconds. Both stopped before the second action because the capture tool immediately checked for the requested size while the window still measured 750 × 475. The revised test waits for two consecutive size readings to agree and allows one retry. The final run completed both actions and exited successfully. No launcher code changed.

An earlier reservation expired and another attempt stopped at a macOS Documents prompt while writing diagnostics. Later runs kept those files in the temporary profile. All five attempts verified that their processes were idle and removed the installations, profiles, sample data and disposable builds.

## Verification

The fresh build passed 37 focused tests. Five offline SDK cases covered ordered, reversed, incorrect and duplicate selections and a permission error. The same suite passed with delayed responses. Four screenshot tests covered delayed, dropped and permanently unsuccessful resize requests and an unexpected page.

```sh
.stage/node-runtime/bin/node .beads/reports/2026-12-19-raycast-finder-sdk/replay.mjs
```

The [replay](replay.mjs) checks the [same-session result](session.json) and [earlier records](record.json) without opening Finder. Supply one private run directory to verify the latest evidence, or the two earlier directories in order, four files then 24, to verify the earlier evidence. The screenshots and raw logs remain local.
