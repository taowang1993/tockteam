# Saved Menu Worker Progress Client Publication Review

## Scope And Pins

Static review of the final report-directory assembler and its pinned inputs. I applied the code-simplification, security-and-hardening, and performance-optimization references. I did not execute the assembler, portable checker, tests, or archived code.

| File | SHA-256 |
| --- | --- |
| `work/archive-saved-menu-worker-progress-client-evidence.mjs` | `a93eb38eaddc4e2eb49f2842ae2f9ff35bfef6b4e1a175b8b62317235053f15b` |
| `work/saved-menu-worker-progress-client-pack-config-01.json` | `68aa5dce7373c8b23f281418fe1288ac6e041c9e7df134b6efeb5c50d43b3229` |
| `work/saved-menu-worker-progress-client-proof-index-01.json` | `9bd08df65292c990c5d72fc1e87f315779e982e51631ab7139bacc3a9fdc5144` |
| `work/saved-menu-worker-progress-client-pack-exec-result.json` | `b5302115e8ea05c231644f2fb3fd6eda354951d8e01805eeba3b7ccdce5d5ccd` |
| `work/saved-menu-worker-progress-client-postpack-exec-result.json` | `18d2d39473ce1b27805fcfb4004386f0cb70a23b220a4682ed548743f89247c5` |
| `work/saved-menu-worker-progress-client-report.md` | `6a2357949aec1866ab2c8cd658c2ce6727f99ee9b99d251ee54162bdbd201130` |
| `work/saved-menu-worker-progress-client-packing-review.md` | `e8b761ebfa1966d48af0581d4360048b2ef7b7a8b1729fc311dc831fff57b029` |
| `work/verify-saved-menu-worker-progress-client-evidence.mjs` | `a12ebbdcd20491e8d29c091a0eddb7723618889c4493ffd0612473b04ca79fb9` |
| `work/saved-menu-snapshot-custody-prepare.mjs` | `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b` |

The assembler pins its own source hash, the setup helper before import and again afterward, the source report/reviews, pack index and compressed payload, the actual packer return, and the separate post-pack original-inventory verifier return. The saved return objects have terminal exit code 0 and no `session_id`. The portable checker is a pinned artifact, but has not been run.

## Confirmed Findings

**Current findings: 0. Product findings: 0.**

The assembler copies a fixed 12-input list plus `checks.json` and `SHA256SUMS`, producing 14 report-directory files. It creates the new destination exclusively, copies only after validating the pinned inputs and actual packer return, uses the reviewed bounded file reader and directory pin, limits the archive reads, sets copied artifacts to mode 0600, and checks the final leaf set against the exact allowlist. It rechecks source identities and hashes and confirms the repository remains at the pinned clean HEAD with only the expected new report paths.

The captured packer return `44db94` exits 0 and matches the saved index on 147 entries, 1,798,309 raw bytes, and 452,799 compressed bytes with SHA-256 `e288403f7fcf726189331804cd697e5456a18ccb45f0b605475896a39d1fcfd7`. The separate original-inventory verifier return `865846` exits 0 and records 115 inventoried inputs / 813,634 bytes, 29 original API joins, four absent fixture roots / 2,522 cleanup bytes, and the historical and final test totals. These are two distinct saved results; the latter is not the portable archive checker.

The output schema keeps `actualPackerReturn` and `actualPostPackOriginReturn` in `checks.json`. The packer's `checksPassed` index flag is treated as metadata, while the actual successful packer return is separately checked and preserved. The report accurately says the portable checker still needs to be run and that neither the saved origin attestation nor the portable checker authenticates execution origin by itself.

The assembler is a bounded metadata operation over fixed inputs and a compressed payload capped at 4 MiB. Its explicit input list and reuse of the canonical custody helper keep the implementation legible for this narrow publication step; I found no material simplification or performance issue in scope. It parses and copies archived evidence as data and does not import or execute it.

## Historical Findings And Limits

The separate packing review documents two historical P2 findings in early portable-checker drafts: receipt-name/terminal-shape validation and consistency between captured TAP titles/warning fields and parsed output. The final checker source pins and addresses those cases before its first execution. This publication review does not claim that checker execution has occurred.

The report-directory assembler itself passed the recorded syntax check, but has not been executed. The portable checker has also not been executed. Therefore there is not yet a publication-directory verification result. The actual packer and post-pack original-inventory verification are independently saved results; their external execution-origin authentication remains a separate requirement. This checkpoint proves no worker process, real IPC transport, native addon, performance measurement, or full-goal completion.

**Verdict:** No current static finding for the assembler's stated metadata-publication scope. Publication and portable-checker verification remain pending. All three review references were applied.
