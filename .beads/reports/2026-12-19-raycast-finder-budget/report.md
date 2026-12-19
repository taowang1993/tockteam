# Finder Selection Timing

December 19, 2026 · `tockteam-qwzg.8.34` · `6e554dd0`

**Both live checks passed.** The signed test app returned all 24 temporary files in 4.197 seconds and returned the same set on a new request in 4.205 seconds. Four-file reads took 3.599 and 3.679 seconds.

## Confirmed Finding

One confirmed finding, fixed and verified on this Mac.

1. **Medium — Large Finder Selections Timed Out.** In [the original check](../2026-12-19-raycast-finder-cancellation/report.md), a command received no selection for 24 files. In [the reader](../../../src/user-raycast-finder-selection.h), resolving Finder’s process address consumed part of the time available for reading the selection. The fix accounts for up to 500 ms of address setup separately. No partial selection is returned on failure.

## Measurement and Fix

With the original code, process address lookup took 1,122.910 ms and the first permission check took 2,462.771 ms. The reader finished only 20 of 25 native calls, one to get the selection and 19 to get file URLs. Two experimental list queries on four sample files failed to return a usable list.

At `380e689d`, four concurrent URL requests still produced mostly sequential replies. The final call returned 4,016.3 ms after the host started the read. The reader rejected that selection. Two earlier attempts lost Finder focus and were excluded.

The final implementation reads URLs serially, in Finder’s order. The deadline is the earlier of four seconds after address setup or 4.5 seconds after starting the native read. The five-second helper limit, two-second limit per event, checks of the original Finder process, permission checks without prompting, and size limits remain in place.

## Cancellation and Recovery

- For both sizes, the caller cancelled during the first URL request. The four-file lookup rejected in 0.566 ms and the 24-file lookup in 0.305 ms. These times measure how quickly the caller learned of cancellation. The native helper exited later.
- A separate test let Finder finish after cancellation, then sent the late result while another request was pending. Neither late result reached the caller or settled the new request. Each new read returned the full set. All eight helpers exited.
- The driver checked the frontmost sample window before each step. I inspected both Finder captures. The four-file image shows only rows 01–04 highlighted. The 24-file image is scrolled to the bottom. The driver independently checked the full set of paths for missing, unexpected or duplicate entries.

## Verification and Limits

The [native fixture](../../../tests/fixtures/user-raycast-finder-selection.m) reproduced the failure before the fix. All 54 native cases, 333 regression tests across 25 files, 37 focused tests in the private build, and the TypeScript check passed. Counts overlap. In a separate extension test, the command received all 24 fixture paths in order after a simulated 4.2-second delay.

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-finder-selection-native.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
.stage/node-runtime/bin/node .beads/reports/2026-12-19-raycast-finder-budget/replay.mjs
```

The [offline replay](replay.mjs) checks [saved timing and cleanup records](record.json) against the source revisions and the [two temporary timestamps](../2026-12-19-raycast-finder-timing/timing.patch). The timestamps were added only to the private test builds. The original diagnostic build also recorded the individual setup phases. All runs removed their temporary installations, profiles and build directories after verifying they were idle.

This was an ad hoc signed test on one Mac with an existing Finder grant. The checks used the installed app’s selection reader and a private test driver. A live public SDK command and release signing remain separate checks. Larger or slower selections can still reach the deadline.
