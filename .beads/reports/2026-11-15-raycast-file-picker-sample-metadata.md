# FilePicker Sample Metadata Comparison

The November 15 iPad file check ended before `Fixture Selections Verified`. Its 20-minute wait expired at 07:15:28 UTC; cleanup finished at 07:16:47 UTC. The original run remains failed. All 48 observed owned processes stopped, its original process group retired, and no SecurityAgent appeared. No native cancellation, normal application quit, focus/modality, or timeout/close/replacement acceptance is established by this attempt.

Confirmed findings: **1**, fixed in the source verifier.

1. **[P2] Post-interaction checks confused selected sample metadata with changed input contents.** The three sample files retained their SHA-256, device, inode, owner, mode, size and modification time, but their change times differed. The selected empty `Sample Folder` also had a different change time. The CLI's full-snapshot comparisons would reject these changes after a successful manual flow. The outer runner independently did reject the first changed sample during terminal auditing. The separate form-verification timeout is not explained or fixed by this finding.

`scripts/raycast-owned-file-picker-proof-scene.mjs` now provides one comparison for use after manual interaction. It permits and reports change-time differences only for `.hidden.txt`, `second.txt`, `visible.txt` and the selected empty folder. Every other recorded field remains strictly compared. The CLI uses it after interaction and after normal quit, preserving both raw snapshots and explicit metadata-delta reports.

Admission, preparation, source members, fixture plan, source/sample parent directories, receipts, and the bounded no-follow reader remain strict. Within each read, change time, link count, ownership, mode, size and hash checks still apply. The helper neither writes fixtures nor determines why metadata changed. Extended attributes and their origin remain unverified; an unchanged permission mode does not prove unchanged access-control metadata.

Verification used the existing Node test runner and pinned Node runtime. A regression exercising the actual CLI comparison failed before the fix (`6af1a1`, exit 1) on the expected sample/folder change-time differences. The same command then passed (`a8b270`, exit 0):

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-name-pattern='CLI preserves chosen sample contents' tests/raycast-packaged-desktop-proof.test.ts
```

The final focused suite passed **158/158**, with no skips or failures:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test tests/raycast-packaged-desktop-proof.test.ts tests/raycast-owned-file-picker-preparation.test.ts tests/raycast-owned-file-picker-preparation-mode.test.ts tests/launcher-owned-file-picker-proof-mode.test.ts
```

The tests cover both CLI checkpoints, preserved raw timestamps, reported deltas, rejection of changed sample contents/identity/mode/modification time, protected-source changes, missing/extra sample names, invalid timestamps, and existing symlink/hardlink refusal. Type checking passed:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

A read-only comparison of the original prelaunch snapshot against the current original samples passed the new comparison and reported exactly four change-time deltas. The original fixtures were not modified. This is a source-verifier result, not a replay or a successful native test.

Raw evidence is under `/Users/taowang/Documents/Codex/2026-10-31/read/work/file-picker-metadata-diagnosis.noindex-FU6w4S`: `focused-final.result.json`, `focused-final.stdout.log` (SHA-256 `b07bc87dec3f7ab2a274236740c76efa112540114531262a2780a686ef4ad521`), `red-green-observation.json`, and `actual-input-comparison.json` (SHA-256 `fafba70bc1b670eb10f22a54004ece96a28232b6253b6e182d43286fb8e55b10`). Original failed runtime receipts remain under `/Users/taowang/Documents/Codex/2026-10-31/read/work/file-picker-ipad-retry.noindex-QpzroW`; its `terminal-observation.json` SHA-256 is `b33a74ddd1a5bc0e37952e2ccee5df8a63b3e709a00bd4196b02e4bf68e595ee`.

Root and an independent read-only reviewer applied all three review references: simplification, security/hardening, and performance. The final code review found **0 confirmed new findings**. No product UI, bundle, system installation or SDK was changed or run for this correction.

The consumed outer runner remains immutable and still enforces its original strict comparisons. Before another native run, a fresh reviewed successor must use the same narrow comparison only after interaction, bind the exact sample IDs to their physical paths, retain strict prelaunch pins and all non-sample checks, and report metadata changes rather than claim identical inputs. A fresh case and immediate foreground approval are still required. `tockteam-qwzg.8.3.11.4` covers this finite source-verifier correction; the native parent and full compatibility goal remain open, with 13 unfinished broad families.
