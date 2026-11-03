# Reviewed Source CPU Build

The CPU product build at clean source checkpoint `c707508c362b24f7d9b616bd2560f38ac1a234da` (product source `0745183c1715c27001ffdd3be860ca96c6557bb6`) passed on November 2, 2026. Task `tockteam-qwzg.10.5.12.9` records this finite build. The full macOS Raycast compatibility objective remains incomplete: 37 groups, 131 clauses, exactly three exclusions, and the approved extra controls.

## Accepted Evidence

The fresh second attempt ran from 05:51:20.796 to 05:56:17.955 UTC. The outer tool returned exit 0 (`9be8d0` → `eb97ab`), the supervisor and driver completed, and Root independently rehashed the finished outputs before admission (`c13358`, exit 0). See [admission](data/launcher-next-cpu-build-actual-admission-02.json), [actual supervisor](actual/supervisor-result.json), [actual driver](actual/driver-result.json), and [output manifest](actual/outputs.json).

| Check | Accepted Result |
| --- | --- |
| Source inputs before and after | 3,117 regular files; 236,334,630 bytes; unchanged |
| Staged runtime before and after | 292,383 entries; 232,813 files; 40,739 directories; 18,831 literal links; 2,626,559,813 file bytes; unchanged |
| Finished outputs | 225 entries; 207 regular files; 18 directories; no links; 66,656,576 bytes |
| Output custody | All 207 regular files have one filesystem link; current FD hashes and post-read metadata match the saved manifest |
| Host declarations | 22,236 bytes; unchanged SHA-256 `dbcdfb17729afeff2f674215f9784f48c11ae46b35e5601268309c8accc1a841`; one link |
| Process cleanup | All 18 observed inner actors stopped; supervisor and outer launcher closed; no unresolved, remaining, or unknown-group actors |
| Logs and temporary data | Both streams drained within write-side caps; fresh private TMPDIR removed; no new SecurityAgent observed |
| Runtime and source checkpoint | Staged Node 24.20.0 remained pinned; Git remained clean at the build checkpoint |

Output metadata SHA-256 is `ab57f124afe2092fbe417b98754331e0910789c2115c44b77e526f941a8d38b6`. The staged tree retained metadata SHA-256 `a01f537d06b28c953643d99cdad2f51e779f23f3060e00f79df76a28acb88a53`.

## Output Changes

Eighteen files changed. The other 189 output files retained their bytes. No output path was added or removed. Full old and new hashes are in the admission record.

| Output | Old Bytes | New Bytes |
| --- | ---: | ---: |
| `dist/client.js` | 669,618 | 669,587 |
| `dist/client.js.map` | 1,277,792 | 1,277,836 |
| `dist/launcher-preload.cjs` | 248,157 | 248,126 |
| `dist/launcher-preload.cjs.map` | 510,206 | 510,250 |
| `dist/launcher.js` | 1,153,722 | 1,153,844 |
| `dist/launcher.js.map` | 2,207,826 | 2,207,986 |
| `dist/main.js` | 4,448,658 | 4,456,417 |
| `dist/main.js.map` | 9,189,906 | 9,205,094 |
| `dist/preload.cjs` | 169,034 | 169,003 |
| `dist/preload.cjs.map` | 411,768 | 411,812 |
| `dist/trusted-raycast/build.json` | 516 | 516 |
| `dist/trusted-raycast/child.mjs` | 425,603 | 423,777 |
| `dist/trusted-raycast-can-i-use/build.json` | 505 | 505 |
| `dist/trusted-raycast-can-i-use/child.mjs` | 267,237 | 265,331 |
| `dist/trusted-raycast-kaomoji/build.json` | 510 | 510 |
| `dist/trusted-raycast-kaomoji/child.mjs` | 339,801 | 337,975 |
| `dist/user-raycast/api.mjs` | 201,341 | 199,435 |
| `dist/user-raycast/child.mjs` | 781,360 | 779,460 |

## Findings and Preserved Failures

1. **P2 — Build reader rejected foreign-realm object prototypes. Resolved.** The first actual attempt stopped before stage comparison or compilation. The source file's full hash and all seven identity values matched; a strict object comparison rejected the JSON parser's foreign JavaScript realm. Driver 03 copies identity fields into its own realm while retaining the original row digest. A read-only consumer check passed against all 3,117 unchanged pinned inputs. [First-attempt assessment](data/launcher-next-cpu-build-first-attempt-assessment-01.json), [corrected diagnosis](data/launcher-next-cpu-build-input-identity-diagnosis-correction-02.json), and [consumer regression](data/launcher-next-cpu-input-realm-consumer-check-01.json) preserve this history. The stopped run's supervisor and driver records are under `first-attempt/`.
2. **P2 — Combined receipt scope field was ambiguous. Resolved.** Build tools did execute: Git, bsdtar, esbuild, clang/clang++, ld, and TypeScript tsc. “Third-party command” meant a user-exposed Raycast extension runtime command. The [scope clarification](data/launcher-next-cpu-build-execution-scope-clarification-01.json) explicitly rejects any generic claim that third-party processes were absent. Frozen receipts remain unchanged.

The final [independent review](data/launcher-next-cpu-build-final-evidence-review-01.json) applied simplification, security/hardening, and performance references. It records one original evidence-wording finding, one resolved, and zero remaining. No product defect is claimed by this finite build review.

Two subsequent Root receipt-reader errors are also preserved: an oversized tool response was truncated, then a check incorrectly expected a direct `head` field in the outer execution receipt. The corrected check validates its pinned GO and the inner source headers. Both errors were corrected without repeating the successful product build. [Reader-error record](data/launcher-next-cpu-build-admission-reader-errors-01.json) indexes four ordered raw output parts; the rejected and corrected Root reader sources are saved as data under `tools/`.

## Limits and Next Work

This is CPU compilation, byte verification, and observed-process custody evidence. Native helpers/addons were compiled and were not loaded or run. No Electron app, GUI, extension runtime command, staging, packaging, installation, real provider/account action, or user data action ran. New bundled child digests have static build evidence only; this build grants no runtime approval.

The evidence is a checked interval, not an atomic snapshot or hostile same-user isolation. Cleanup covers the observed actor set. Full installed dependency-tree integrity is not established. The source-input snapshot, historical authenticated artifact baseline, and exact pinned code remain the authorities; current files were not silently adopted as a new baseline.

The changed root client bundles need a separately checked staging refresh before package verification. The stock stage command is ineligible: its resolver can replace/delete the old npm assembly before the quick branch, and a failed quick precondition can fall through to a full rebuild. No resolver or stage command was invoked here.

Actual app/native/visual/installed, provider, fidelity, release, human acceptance, and the saved-menu 735.324 ms pause remain open. Future app verification still requires the supported extended-display tool and its owned CDP endpoint with full cleanup. Previously completed human native actions must not be replayed merely to improve receipts.

## Archive Use

`archive-index.json` maps exact original source pins to byte-identical new archive files and records new destination identities. The file inventory is bounded and allowlisted; the Node executable and Git configuration are references, not copied payloads. Archived scripts contain original private paths, spent nonces, and run-specific guards. They are evidence data and must not be executed or used to revive old roots or process identifiers.
