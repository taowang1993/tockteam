# TockLauncher Source and Command Checks

December 22, 2026 · Tested source `647dd3af` · Local installation review `7ec0c0c2`

**All 27 platform installation records are current for the tested build.** The [hosted results](../2026-12-22-launcher-hosted/report.md) cover 12 macOS, seven Windows and eight Linux checks. The two revisions tested here produced identical SHA-256 hashes for all 208 build outputs. The local review added an installation assertion and changed the records and documentation.

## Source Checks

| Check | Observed Result |
| --- | --- |
| Mac root suite on the CI revision | 7,890 passed, 49 skipped, zero failures and zero cancellations |
| Mac root suite with the imported reports | 7,891 passed, 49 skipped, zero failures and zero cancellations |
| TypeScript on the CI revision | Passed with no diagnostics |
| Individual files from the compatibility index | All 250 named tests passed in 135 files. The files contained 1,927 passes and one optional skip. |
| Opt-in checks | 44 passed, including the skipped sample comparison, artwork, isolated runtime checks, application metadata and 305 seconds of idle time. |
| Package and bundled checks | 21 package checks, 26 bundled checks and one configured translation preview passed. |

The counts overlap. The two root suites each used six serial files and 1,082 files with concurrency three. The local review wrapper passed the wrong branch name to its last check after the runner had exited successfully. An independent readback verified the branch names and revisions, exit code, counts and directory removal. The [run details](checks.json) include the original log digests.

### Coverage Review

R05 reconciled the [fixed index](../2026-12-18-raycast-overnight/compatibility.json) with the tested revision. It retained all 37 groups, 131 clauses, 510 reference IDs and 629 entries covering 628 distinct clause links. All 217 indexed files matched the [previous reconciliation](../2026-12-21-raycast-reconciliation/report.md). The 123 implementation clauses, three exclusions and five acceptance clauses keep their earlier boundaries. The [individual results](runs.tsv) link every named test to its passing TAP position. Historical screenshots and human observations remain tied to their original builds.

R01 has source and type checks. R02 has [two matching Mac build and refresh sequences](../2026-12-21-launcher-ci/report.md). R04 has fresh packaging evidence. The packed archive matched the earlier receipt across 54 files and 20,341,236 bytes. The three bundled archives included all 11 checked notice and attribution files. The 47 inventory entries comprised 46 source filenames and one supplemental entry. These results establish file integrity only.

## Controlled Command Checks

C01–03 exercised Can I Use, Google Translate and Kaomoji Search with test data. The Kaomoji runtime used 1,822 entries and a simulated clipboard. The configured Translate preview used no live service.

The reviewed commands used nine admitted builds and 142 verified files. An altered digest was rejected first. The source manager then ran 12 initial sessions and seven action sessions. All 20 child process groups exited. No user clipboard, account, running application, service or selected text was used as a test target.

| Case | Result Under Test Controls |
| --- | --- |
| C04 | Chrome copied the sample URL and opened the tab through simulated handlers. |
| C05 | Translate copied a response from a local fixture. |
| C06 | Kill Process requested confirmation and acted on a fictitious process. |
| C07 | VS Code reported a missing project list in the empty environment. With sample projects loaded, Copy Name and Open in Code succeeded. |
| C08 | Brew reported a simulated service start. |
| C09 and C15 | Color Picker copied a sample value. Its menu launched the target command and the target reported success. |
| C10 | The Chrome new-window command completed with its native call intercepted. |
| C11 | An empty selection produced a warning. A sample selection produced a translated copy. |
| C12–14 | Notion, Slack and Spotify stopped at the missing OAuth provider registration. No sign-in was attempted. |

Two early control probes stopped during startup. Two early command attempts lacked access to test-only files. The final run kept the controlled files in its private directory, verified the restrictions and repeated the complete sequence. The inputs and child cleanup were checked separately. Treat these outcomes as source evidence. The installed command exercise and its visible effects remain unverified for this revision.

## Remaining Work

**Nine of the original 13 issues remain open**, including the blocked Linear investigation. The wider 34-issue index includes related owners. Its snapshot has 23 closed, ten in progress and one blocked. No issue was closed on the strength of an installation count.

- R03 still needs a separate owned Desktop check. The 15 command cases need their applicable installed evidence. R04 also requires review of scope, documentation and licensing. R06 remains on hold.
- The [earlier Mac results](../2026-12-21-raycast-mac-verification/report.md) cover H01–07 and A01–05. The operator skipped Session Toast speech (H08). Nine physical keyboard checks (H09–17) stay paused. No additional VoiceOver session is scheduled.
- X01 needs the original Linear diagnostic. X02 retains the documented provider limitation. No credentials, permissions or machine settings changed in these checks.

## Verification

Run from the repository root. The report verifier checks the saved records and their references. With `--logs` and the original run directory it also verifies all 135 TAP logs. It does not launch applications.

```sh
python3 -IB .beads/reports/2026-12-22-launcher-source/verify.py
python3 -IB .beads/reports/2026-12-22-launcher-source/verify.py --ledger
node scripts/ueli/installed-evidence.mjs --release
```

The source runs used `node scripts/ci-root-tests.mjs` and `node node_modules/typescript/bin/tsc --noEmit --pretty false` in clean source snapshots with staged dependencies and disposable test directories. The opt-in checks used the pinned local samples and private folder placeholders recorded in the run details.
