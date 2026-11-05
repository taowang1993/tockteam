# Additional Private App Inputs

The eight remaining first-party files are physically copied into the existing private app and independently whole-hashed: bin/tockteam, bin/tockteam.cmd, client.d.ts, host.d.ts, LICENSE, THIRD_PARTY_NOTICES.md, assets/TockTeam-Desktop.icns and assets/icons/512x512.png. The successful worker exited 0 after 313,190 verified bytes and three new directories. Exact names, owner/manifest preservation, the existing dist directory and directory sync/close checks passed.

The private app now has its exact manifest, 207 CPU output files and these eight extra files: 216 regular files totaling66,971,614 bytes before dependencies. This completes the finite first-party staging task .15. Dependency staging .16 remains in progress; no replacement app package has been built or installed.

Five files use accepted historical full identities and hashes. The three additional .cmd/icon/png files use raw c707508c Git blobs whose object IDs and modes agree at a093a2ae; streamed SHA-256 and Git blob SHA-1 checks passed before source copying. The actual copy then required source file types, modes, owners, sizes, canonical paths and full identities plus expected hashes. Existing source files were never written.

Root and an independent reviewer applied all three review perspectives before the copy. The focused guard fixture used the same body for a genuine six-pass/one-fail RED against source02 and seven-pass GREEN against source03. Source04 changes only the LICENSE literal and keeps the tested guard unchanged. The fixture performs no original or destination filesystem queries.

## Findings and Preserved History

Confirmed extra-copy tooling findings: 5, all corrected; confirmed product findings: 0.

1. **P2 — Nested Shard Binding.** The initial draft applied a WORK-root-only pin reader to a pinned observation shard in a child directory. A narrow exact-path reader now authenticates that shard before source queries.
2. **P2 — App Ancestor Relaxation.** Initial nested copy callbacks relaxed the app identity along with the immediate parent. The app now stays fully pinned for nested writes; only the immediate file parent is relaxed during the exclusive creation.
3. **P2 — Directory Parent Adoption.** Initial mkdir handling replaced the cached parent identity without checking its immutable fields. Each known mkdir now preserves the prior parent device/inode/owner/mode before advancing metadata.
4. **P2 — Immediate Parent Regression.** Source02 accidentally made the nested immediate parent strict during file creation. The focused RED reproduced the refusal; source03 restored the limited immediate-parent rule and all seven boundary cases passed.
5. **P2 — LICENSE Timestamp Transcription.** A valid source03 invocation stopped at the protected saved-shard comparison because the literal ctime was wrong. It performed no original or destination query and created no operation marker. Source04 uses the exact accepted record, and all five historical rows were programmatically compared before the successful copy.

The first fixture command also had a positional-argument error: Node interpreted the consumer as an extra test, and its missing cfg check refused before helper or original I/O. That actual output is preserved and is not counted as the behavior RED. The corrected fixture passes the source path/hash through task-specific environment variables and selects only its exact test file with test concurrency4.

Additional safeguards bind post-copy destinations to the copier's returned identities, use exact per-file hash budgets and preflight all receipt paths before source queries. The copied files and directories remain in the private app; no partial data was deleted or silently adopted.

## Remaining Work

Stage the85 production and245 additional tool roots with their548 present aliases; preserve the absent optional Windows-sign edge. Finish direct selector evidence, sealed Electron42.3.0, private build control, actual package build and inspection. The full37groups/131clauses/exactly3exclusions+extras, native/provider/installed/human acceptance and735.324ms pause remain open.
