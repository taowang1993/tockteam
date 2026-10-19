# Extension Preferences Responsiveness

Opening extension preferences now yields between authenticated installations and reserves the editor before its first pause. Cancellation, source loss, a blocked owner or exact dismissal stops preparation without granting an editor or publishing a late form. An old read cannot dismiss a replacement, even with the same owner and token. Final digest, namespace, approval, enabled-state and command-preference checks remain in place immediately before publication.

Source checkpoint: `91ccbc954db1de1f742975cf927268f6e87fc669`. Beads child `tockteam-qwzg.8.13.8.1.2` is a finite source-only slice; the parent and full 37-group goal remain open. Machine-readable proof: `.beads/reports/2026-10-19-raycast-preferences-responsiveness.json`.

Total confirmed findings: **1**, fixed at source scope.

1. **P2 — Opening preferences paused the app while checking the full roster.** Affected path: `src/user-raycast-install-selection.ts:80`. The prior synchronous full-roster read produced a largest measured event-loop gap of **1555.2 ms** before publication. The fix preserves the same authenticated roster semantics, streams one entry at a time, and checks the captured reservation and source around each yield. Status: fixed and verified through public lifecycle checks, connected first-party command/Host/IPC/preload/dialog proof, compiler and independent review.

The same benchmark tool and admitted fixtures were used before and after. Each of 64 managed installations plus legacy retained current and previous versions, with 16,773,120-byte candidate inputs, 128 KiB manifests, 128 declared commands (126 built, two unbuilt) and 128 installed files. JavaScript contains comment bytes only and is never imported. Each run used 3,287,587,172 bytes, 25,156 files and 264 directories with no symlinks; all four small/large benchmark roots are absent after identity-checked cleanup.

Across three samples, the largest preferences-preparation event-loop gap changed from **1555.2 ms to 100.5 ms**. Preparation median wall time was **1551.5 ms before and 1538.4 ms after**. This supports a scheduling improvement, with no total-speedup or pause-free UI claim. The final samples still include pauses near 100 ms. Other flows in the same tool serve as context, not independent throughput improvements.

The fixture creation warms filesystem data, manifest padding is inert rather than maximum functional metadata, RSS is a final snapshot rather than a peak, and the shared machine also ran peer verification. This does not establish cold filesystem, maximum private metadata/depth/entry bounds, other-machine, actual Electron painting or installed-release performance.

Fresh verification:

- Public RED selected one test and failed for the uninterrupted-roster assertion; after the fix the owner suite covers normal and failed publication, exact acknowledgement, pre-publication admission, source/blocked/signal/dismiss retirement, no post-retirement publication, replacement identity, enabled/digest checks and acknowledged-editor save/pick behavior.
- Parent final focused run: **135/135**, no failures or skips; all 15 test hashes still match. Independent final: **135/135**, matching recorded test hashes. These overlap and are not additive.
- Parent and independent direct compiler checks exited 0. Ten `write:false` graphs against `50f2079c` have 248 current matching inputs; eight graphs are byte-identical, selection adds 438 bytes and Main adds 429 bytes, non-minified. No new external dependency or renderer source change.
- All three review references were applied. No unresolved confirmed finding remains in this finite slice. A development test run was 17/18 because its selection fixture included an extra preference-only field; the corrected exact request passed the final run, without a production change for that fixture error.
- All 16 recorded runner/root groups were checked stopped. Focused tests check their known detached first-party children; a complete child-launch journal was not enabled, so this is not a certificate for every started PID.

Exact parent verification commands:

```sh
.stage/node-runtime/bin/node --test --test-timeout=30000 tests/user-raycast-preferences-editor-owner.test.ts tests/user-raycast-preference-picker.test.ts tests/user-raycast-preference-settings.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-preferences-editor-ipc.test.ts tests/user-raycast-preferences-open-proof.test.ts tests/user-raycast-preferences-open-main.test.ts tests/user-raycast-preferences-command-owner.test.ts tests/user-raycast-preferences-editor-readiness.test.ts tests/user-raycast-installation-main.test.ts tests/user-raycast-installation-ipc.test.ts tests/user-raycast-argument-main.test.ts tests/user-raycast-command-metadata-main.test.ts tests/user-raycast-preference-picker-contract.test.ts tests/user-raycast-alert-reset.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --smoke
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity
```

The parent ran these through `/tmp/tockteam-raycast-swatch-run.mjs`, which recorded the detached root group and exact test hashes. Raw logs and receipts are linked in the JSON proof. The reviewed runtime was confirmed as Node 24.20.0 / SQLite 3.53.4 after another authorized session's staging operation; dependent calls were held during that operation. This slice did not run product build/stage, install, native effects, GUI capture, third-party commands, push or create a worktree. No React source changed, so React Doctor was not repeated.

Main menu refresh remains a synchronous roster consumer. The full requirement audit, guarded Desktop/native/OS-link/installed/real-command and human acceptance gates remain unverified. No supported extended-display control is exposed here, and no foreground or raw launch workaround was used. Restart Electron after a coordinated rebuild to try the UX change; the running/installed application has not been updated by this slice.
