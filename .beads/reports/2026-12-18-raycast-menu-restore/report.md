# Saved Menu Restore Timing

A comparison on the same Mac used the same 64 saved buttons, one process and one sealed fixture. The longest event-loop pause per run fell from **543.4–556.7 ms** with the synchronous reader to **46.6–49.4 ms** using the existing Mac batch reader. Total restoration time changed from 1146.2–1174.7 ms to 777.2–821.3 ms. These numbers separate the time when Node could not handle another event from the time to finish restoring the collection.

## What the Comparison Establishes

1. **Medium severity — Saved menus could stall input during synchronous reads.** In `src/user-raycast-catalog.ts` the final synchronous visit took 540.6–553.6 ms. With the Mac reader the final visit took 41.8–46.6 ms after the batch wait. The bridge built from `src/user-raycast-menu-native.mm` matched the earlier app's bridge by SHA-256. No product code or timing threshold changed for this experiment.

This comparison confirmed one timing finding. The former **735.324 ms** result still requires verification in the signed app on the extended display. This run measured Node and the compiled reader with simulated menu controllers. It excludes native menu creation, application startup, menu clicks and visible repaint. It cannot establish a signed release pass or explain all of the prior delay.

## Controls

The source was `8270e79991a9cfebbcbf86cd3dd66faa5fb7cc19`. One warmup for each reader preceded four pairs with alternating order. Each measurement used a fresh set of controllers. Identical ordered payloads reached the simulated ports after independently checking that every generation identifier was unique and well formed. Every 64-button run restored and closed 64 controllers, started zero commands and reported zero errors. Both readers used the same 25,415-file fixture of 3,292,041,188 bytes. The smaller paired run restored two buttons. All five test trees passed content and identity checks before removal.

The [measurements](result.json) retain exact arguments, unrounded series, the two warmups, file digests and cleanup receipts. All 84 focused tests passed. The unmodified stock benchmark ran three sizes before the paired experiment. Its separate maximum pauses were 548.938, 545.026 and 552.852 ms.

## Reproduction

Run the recorded commands in a disposable source copy with the pinned Node runtime, initialized dependencies, an idle Mac, and ample free memory and disk. For the paired commands only, build the bridge into the copy's `native` directory with the recorded build expression. In `scripts/user-raycast-roster-benchmark.mjs`, after `fixtureSnapshot = captureRosterFixture(createdRoot)`, replace the block starting at `const search = createUserRaycastLauncherSearch(() => catalog)` up to the loop that checks `sourceSha256` with [the measured block](paired.txt). Keep the indentation and add one blank line after the block. Verify the resulting digest against `inputs.comparison` before running the two paired commands. The stock validation and teardown remain in place.
