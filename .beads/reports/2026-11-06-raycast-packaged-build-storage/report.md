# Packaged Build Storage Verification

The private packaged Mac app passed the Build Storage check on November 6, 2026. This closes only `tockteam-qwzg.10.5.12.21`. The full 37-group, 131-clause compatibility objective and its three agreed exclusions remain unchanged and incomplete.

The verification source was `52a602d5ca90a75868b8ab5fa358a47f2efb2c9d`. Package proof SHA-256 `cc2b97cf2e39258801ff81395e401b5e444017ddf1624d6278babe0037d68ae1` binds the signed copy to a current whole-bundle baseline; it does not establish upstream provenance or historical whole-runtime body/metadata revalidation. The run reused the existing signed private copy, installed it once into an owned private Applications directory, and exercised the actual packaged renderer, preload, Main IPC, and Node storage worker.

## Observed Behavior

- Build Storage opened while extensions were disabled and none were installed, without scanning automatically.
- Four first-party fixture builds were listed and measured. Busy controls became disabled during work.
- Cancel and Escape preserved all records and returned focus.
- Live-owner and pending-tool removals were refused with folders and journals preserved.
- The unknown-activity record remained visible with its Remove control hidden.
- Explicit confirmation removed the finished build, its registry entry, claim, and actor record.
- Pagination showed 32, 2, then 32 rows across 34 retained records.
- After a clean quit and reopen, the removal persisted, live/pending/unknown builds remained, and no automatic scan ran. The second session also quit cleanly.

## Result and Cleanup

The consumer ran from 05:12:13.941 to 05:21:41.530 UTC. Its final result reports both `checksPassed: true` and `cleanupPassed: true`, with no errors, failed requests, changed protected files, remaining owned processes, or unowned marker matches. The supervisor reports exit 0, verification complete, and stopped. The consumer records no SecurityAgent appearance. It observed and stopped 101 processes; the consumer recorded 84 observations.

The temporary installation and backup copies were removed. The run's Applications and Backups directories are empty. Its private profile was preserved. ASAR, native components, the signed source bundle, tracked source, and protected output files remained unchanged. The original installed app and user profile were untouched.

This run intentionally skipped same-artifact reinstallation and forced rollback. The archived result explicitly records those exclusions from this finite run. It does not claim those transitions passed here.

## Screenshots

All five PNGs were independently hashed against the producer result and inspected. Each is 3024 × 1898 pixels, using a 1512 × 949 CSS viewport at DPR 2, dark appearance, and no skin. Text and controls are readable; scrolling exposes the confirmation and later records.

| State | Capture |
| --- | --- |
| Before Check | [Open](packaged-build-storage-before-check.png) |
| Measured Builds | [Open](packaged-build-storage-measured.png) |
| Removal Confirmation | [Open](packaged-build-storage-confirm-removal.png) |
| Finished Build Removed | [Open](packaged-build-storage-removed.png) |
| Reopened App | [Open](packaged-build-storage-reopened.png) |

![Measured Build Storage](packaged-build-storage-measured.png)

The geometry is emulated. These captures establish the scoped packaged UI behavior; physical-screen fidelity and human visual acceptance remain open. The app used nonfocusable windows, showInactive, and authenticated checks of its own Electron focus. Global macOS frontmost state was not independently asserted.

## Evidence and Limits

[Final consumer result](result.json), [supervisor result](supervisor-result.json), [pre-cleanup checkpoint](checks-before-cleanup.json), [file baseline](protected-files.json), and [manifest](manifest.json) retain exact bytes and SHA-256 values. The checkpoint truthfully has cleanup incomplete; only the final result establishes cleanup.

The source change added a guarded pre-cleanup checkpoint and single-install verification mode. Its focused suite passed 42/42 and direct noEmit passed; [verification receipt](launcher-packaged-checkpoint-verification-01.json). All three review perspectives were applied to that helper change. Independent publication review found one material provenance wording issue, corrected here by removing an unsupported source-to-build lineage assertion; no material findings remain. No product rebuild or product source change occurred for this run.

Earlier attempt03 timed out during repeated-copy cleanup and has no final consumer success. Its [failed supervisor result](attempt03-failed-supervisor-result.json) remains failed. That attempt's partial app, private profile, and unpublished captures are preserved in their old cache root and were not reused or admitted here. This successful run removed its own copies only.

The fixtures contain synthetic first-party storage data. No extension command, native ABI constructor, third-party provider, account, user clipboard, global input, or Keychain interaction was exercised. The open image-fidelity, native/human, provider, whole-product, and saved-menu performance checks remain open. The saved 735.324 ms pause is unchanged; no native64 benchmark was retried.
