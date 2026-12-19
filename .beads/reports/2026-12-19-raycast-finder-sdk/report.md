# Live Finder Selection Through the Public SDK

December 19, 2026 · `tockteam-qwzg.8.34` · `8f08822b`

**Both selections matched in separate launches.** The extension received all four expected paths in 3.770 seconds and all 24 in 4.024 seconds. Neither result contained an extra or duplicate path. There were **zero new confirmed product findings**. The capture tool stopped before the second action in each launch, so two consecutive reads in one session remain unverified.

## What Ran

The temporary **Check Finder Selection** command called `getSelectedFinderItems()` from `@raycast/api` once when **Check Selection** ran. The extension compared every returned path with its expected sample set, regardless of order. A separate check verified the count displayed in **Selection Matched**. Each action started one native helper. The times above measure the SDK call. From invoking the action to observing the result took 3.849 and 4.135 seconds, respectively.

Both runs used the same ad hoc signed application bundle, [Finder timing fix](../2026-12-19-raycast-finder-budget/report.md) and extension template. Only the temporary sample directory differed in the generated command. The app ran on one Mac with existing Finder access. No release signature, notarization or new permission grant was tested.

## Visual Evidence

I reviewed Finder, the selected command, the Actions menu, **Reading Selection** and **Selection Matched** for each completed read. Finder showed only rows 01–04 highlighted for the smaller selection. The larger selection was scrolled to the bottom, with 24 selected rows independently reported by Finder accessibility. The full path comparison covered the rows outside the image.

The launcher captures used `dist/launcher.html` at 1512 × 949 CSS pixels and 2× scale. All eight images measured 3024 × 1898 pixels. The launcher was visible and focused, with the dark theme, no skin and no recorded renderer errors at those captures.

## Test Limitations and Cleanup

On reopening, the capture tool measured the launcher's normal 750 × 475 size. Both runners exited with status 1 at the size check. The second selection was never submitted in either run. The results above come from the completed first action in each run. No launcher code changed.

One earlier reservation expired. A second attempt stopped at a macOS Documents prompt while writing diagnostics. Subsequent runs kept those files in the temporary profile. All four runs verified that their processes were idle and removed their installations, sample data, profiles and disposable builds.

## Verification

Each build used for a completed read passed 37 focused tests. Five offline SDK cases covered ordered, reversed, incorrect and duplicate selections and a permission error. The suite also passed with delayed responses. These are repeated checks of the same cases.

```sh
.stage/node-runtime/bin/node .beads/reports/2026-12-19-raycast-finder-sdk/replay.mjs
```

The [replay](replay.mjs) checks the [saved records](record.json) against the tested source revision and the prior timing report without opening Finder. With the two private run directories supplied in order, four files then 24, it also verifies the original logs, SDK responses and screenshot hashes. Both modes passed. The screenshots and raw logs remain local.
