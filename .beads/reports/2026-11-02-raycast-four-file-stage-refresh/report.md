# Verified Four-File Stage Refresh

The staged Desktop runtime now contains the four changed bundles from the admitted CPU build. The one-shot refresh returned exit code 0, passed its full before/after stage checks, and received independent Root admission and a final review using all three review references. This completes the finite stage-refresh work in `tockteam-qwzg.10.5.12.10` once this evidence is published. The complete macOS compatibility objective remains incomplete.

The product source is `0745183c1715c27001ffdd3be860ca96c6557bb6`; the admitted CPU build is recorded at `c707508c` and its evidence commit `b31718ba`. Preparation was frozen at `a3a61ef0af86e85041bf33523da1bb3a87633c65`. The actual refresh ran from 2026-11-02T09:12:38.976Z to 09:17:35.355Z. No source rebuild, stock stage/resolver, package manager, download, installation, app launch, GUI, product native addon/helper, or third-party Raycast extension command was invoked by this refresh. Node and Git tooling did run.

## Changed Files

All targets are under `.stage/dsh-runtime/node_modules/@tockteam/`. Each published regular file has mode 0644 and a new, recorded inode. The exact source/target hashes, prior bytes, backup pins, new inode provenance and three parent-directory identities are in [the output authority](actual/outputs.json).

| Target | Source | Old Bytes | New Bytes |
| --- | --- | ---: | ---: |
| `desktop/dist/client.js` | `dist/client.js` | 657,893 | 669,587 |
| `desktop/dist/client.js.map` | `dist/client.js.map` | 1,250,607 | 1,277,836 |
| `skins/dist/client.js` | `dist/plugins/skins/client.js` | 1,953,640 | 1,954,522 |
| `trusted-raycast/dist/runtime.js` | `dist/plugins/trusted-raycast/runtime.js` | 123,722 | 132,913 |

The prior four byte streams remain in `backup-00.bin` through `backup-03.bin` inside the fresh owned root `/Users/taowang/projects/tockteam/.cache/launcher-stage-refresh.noindex-b7c8c862-e439-41f1-97ad-9c0df8ac839a`. The observer independently checked their complete bytes and the four published files. The rename sources are absent after publication. This report archives their custody receipts, not the backup payloads.

## Stage and Input Checks

The producer authenticated and checked all **292,383 stage entries** before and after: 232,813 regular files, 40,739 directories and 18,831 literal symlinks. The stage grew by exactly **48,996 bytes**, from 2,626,559,813 to 2,626,608,809 file bytes, with exactly four expected content overrides. The other content, modes, namespaces and immutable physical metadata matched the admitted baseline.

The physical comparison masks only inode, size, mtime and ctime for the four replacement files, retaining device, owner and mode. It masks only mtime and ctime for their three parent directories, retaining device, inode, owner, mode and size. It retains all seven fields for every other row. The masked digest is identical before and after:

`62f0c2b590b15e5a44f44a798180a8237e50d096a8d820b649a8a9d120786a92`

The complete raw physical digest changed from historical `a01f537d06b28c953643d99cdad2f51e779f23f3060e00f79df76a28acb88a53` to:

`e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6`

The after-check logical-row digest is:

`e1fc50d903a27eebc86803533fa2e7033a1a65bd0f647b5ccc6927bb35e5a485`

**The current stage authority is the original authenticated gzip inventory plus the four replacements in [actual/outputs.json](actual/outputs.json), together with the new raw physical digest above.** The historical `a01f…` digest alone is no longer a current-stage baseline. No baseline was silently adopted.

The producer rechecked 3,117 core inputs / 236,334,630 bytes, 678 supplemental artifacts / 37,063,102 bytes, three small sources, ten source namespaces, and all 225 `dist` entries before and after. They were unchanged. The `dist` physical digest remains `ab57f124afe2092fbe417b98754331e0910789c2115c44b77e526f941a8d38b6`. Node's SHA-256 remains `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

Root separately bound the actual external Tool exit 0, GO/start/owner/receipt pins, all eleven copy-progress records, the prior independent full-byte target/backup observation, and a fresh full7 pass of the four targets, four backups, four sources and the known ancestors. It also rehashed Node, small sources, code/config and the original archive, checked Git HEAD/main/clean, and confirmed the owned temporary root was still absent. Root admission did not repeat the full stage hash; the complete stage pass belongs to the pinned producer. The final reviewer checked the saved receipts as data and did not execute a product or probe retired process IDs.

## Tests and Review

The three accepted focused runs are separate: **60/60 copy/planner checks**, **43/43 metadata-digest checks**, and **3/3 private composition checks**, with no failures, cancellations or skips. Exact commands, selected files and raw output are preserved in:

- [Copy/planner aggregate](tests/launcher-staged-file-refresh-aggregate-02.json).
- [Metadata aggregate](tests/launcher-staged-refresh-metadata-aggregate-01.json).
- [Private composition](tests/launcher-staged-refresh-composition-actual-01.json).

The commands used the pinned staged Node, explicit `--test --test-reporter=tap --test-concurrency=4 --test-timeout=30000` selectors and isolated fixtures. Syntax receipts cover the final driver, supervisor and launcher. The earlier helper RED/GREEN history, rejected draft and reader-error receipts remain in the committed preparation checkpoint at `.beads/reports/2026-11-02-raycast-stage-refresh-preparation`; this archive does not duplicate its entire history. Metadata/composition draft setup corrections preceded their accepted runs and are not claimed as behavior RED evidence.

**Final confirmed findings: 0.** Simplification, security/hardening and performance references were applied to the helper, phase, launcher and final evidence reviews.

One earlier confirmed tooling finding was resolved before any actual launch:

1. **[P2] Preserve supervisor custody at the outer timeout.** The unexecuted launcher01 could SIGKILL its supervisor before the supervisor finished stopping its owned driver. Launcher02 removes the outer hard-kill timer, sends TERM at the 660-second soft deadline, drains logs and waits for actual supervisor close. The supervisor owns inner escalation. [Original review](history/prelaunch-review-01.json), [corrected review](reviews/prelaunch-review-02.json). Status: fixed and independently reviewed; no remaining finding. The soft deadline intentionally provides no hard total completion bound for an unresponsive supervisor or kernel.

[Root admission](root-admission.json) and [final independent review](final-review.json) admit only the finite four-file refresh.

## Cleanup and Limits

The supervisor reported its observed driver-tree actors closed, with no unresolved ownership, remaining actor, unknown group or unowned temporary marker. The launcher observed supervisor close, and the actual external tool returned 0. The empty owned TMP was removed. Security monitoring recorded no new SecurityAgent through cleanup and terminal binding. Driver and outer logs were fully drained: 7,459 / 607 bytes within shared 8 MiB / 1 MiB caps, with zero dropped bytes, overflow or logging failure. All historical process/session identifiers are retired and must never be used for later probes or signals.

There is no atomic four-file transaction or hostile same-user confinement claim. All four backups and next files were sealed before the first rename; each mutation had fresh guards and a durable progress receipt. Failures would preserve uncertainty and partial state without automatic rollback or replay. No installed app, user profile, clipboard, account, Keychain or old unmarked cache root was changed.

App/GUI/native/installed verification, screenshots, full requirement/source reconciliation, notices/licensing, provider/account and human/release acceptance remain open. The supported extended-display tool is unavailable; no alternate GUI/native launch is implied. The six previously completed human native actions must not be repeated merely to improve a receipt. The saved-menu 735.324 ms pause is unresolved; this refresh makes no performance improvement claim.

The objective remains all **37 groups / 131 clauses plus the approved extra controls**, with exactly the three agreed exclusions: no Raycast OS protocol takeover; unsupported Raycast-managed AI/browser/window/proxy services; Windows/Linux deferred with no universal Store guarantee. This checkpoint does not complete or narrow that objective.
