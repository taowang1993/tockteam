# TockLauncher Package Review

December 22, 2026 · R04 · TockTeam Desktop 0.1.14 · `647dd3af88a5b05fb228f92de2c290d888465e03`

**The three shipped archive hashes agree with the source, build records and Desktop notices.** The [installation results](../2026-12-22-launcher-hosted/report.md) stand. A separate file list inside the Google Translate archive is inaccurate. I preserved the reviewed bytes and prepared an [independent file list](google-translate.sha256) for this revision.

## Finding

**One confirmed finding.**

1. **Medium · Google Translate has a stale file list.** In `plugins/trusted-raycast/vendor/google-translate.tar`, the internal `SHA256SUMS` cannot reproduce the shipped files. Of 1,770 entries, 316 match, 1,408 name absent files and 46 have different contents. Another 334 files are unlisted, excluding the list itself. Anyone checking the internal list gets misleading errors. **Verified, still open in the archive.** The supplemental index covers all 697 regular files, including the original list. The approved archive and its pin remain unchanged. A replacement would have a new identity and need a fresh build and verification.

### What Matched

- The 46 mismatches concern 28 Axios files, nine react-reconciler files, eight scheduler files and `runtime/package.json`. Its dependency declarations match the root of the runtime lock. All 35 entries in `SOURCE-CHECKS.sha256` match. The extra source lock copy is byte-identical to the listed lockfile.
- All 33 runtime packages matched the names, versions and declared licenses in the lock and inventory. I fetched each public package from the exact registry path in the lock, verified SHA-512 before unpacking in memory and compared all 651 regular files. Each relative path and byte matched. No package was installed or executed.
- Seven initial requests had transport errors and succeeded on retry. A first verifier expected only one package to repeat a file. Both agent-base and https-proxy-agent include two byte-identical entries for `dist/index.js` after path normalization. The verifier now checks those two cases explicitly. A complete repeat passed.
- Kaomoji Search and Can I Use matched their internal lists, covering 96 and 85 files respectively. All 25 and 14 source checks and all 62 and 56 runtime checks matched. The three archives together contained all 52 paths named in their notice lists.

## Documentation and Scope

The [Desktop notices](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands), [descriptors](../../../src/trusted-raycast-descriptors.ts), [packaged files](../2026-12-22-launcher-source/checks.json) and [launcher reference](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) agree on Google Translate (`translate`), Kaomoji Search (`index`) and Can I Use (`index`). The check links each source revision, archive digest, destination and extension entry point. It retains the supplemental asciilib notice and Can I Use data attribution. It covers notice presence, recorded declarations and integrity. Legal review and distribution approval remain separate.

The snapshot contains 1,822 kaomoji and 581 browser features. Source limits match the documented 64-item views, the 128 KiB input and 1 MiB output frame bounds and the Can I Use search caps of 256 Unicode scalars, 1,024 bytes and 32 words. Production command invocation remains macOS-only. The Windows and Linux installation checks establish packaging and lifecycle behavior.

The [controlled checks](../2026-12-22-launcher-source/report.md) reached nine ready states among the 12 selected commands. Notion, Slack and Spotify stopped at the documented provider registration requirement. No account was used. The [UI follow-up](../2026-12-22-launcher-renderers/report.md) is a separate local revision.

## Reproduction

The [offline verifier](verify.py) reads the pinned Git objects and checks [the saved record](verified.json) and supplemental list. This check succeeds only when it reproduces the documented discrepancy and all independent checks match. The verifier rejected a changed index and a changed summary in disposable copies. No downloaded package, test installation or build directory was retained.

```sh
python3 -IB .beads/reports/2026-12-22-launcher-package/verify.py
```

To repeat the 33 public registry comparisons, use the optional network check.

```sh
python3 -IB .beads/reports/2026-12-22-launcher-package/verify.py --registry
```

## Remaining Acceptance Work

The [original inventory](../2026-12-21-raycast-acceptance-review/review.json) has 72 entries. **42 have supporting results for their recorded scope.** These are H01–07, A01–05, I01–27, R01, R02 and R05. Earlier Mac observations stay attached to their original builds. Of the 30 other entries, 29 remain pending or limited and one was skipped.

- R03 requires an owned Desktop run. C01–15 need their applicable installed command checks. The standalone installation workflow does not exercise those command effects.
- R04 retains the archive discrepancy above. R06 requires a final review across the evidence.
- H09–17 are nine physical keyboard or shortcut checks. H08, the Session Toast speech check, was skipped at the operator’s request.
- X01 lacks the original Linear cleanup diagnostic. X02 retains the documented sign-in limitation.

These are individual evidence entries. Nine of the original 13 feature issues are open, including the blocked Linear investigation. No release was approved.
