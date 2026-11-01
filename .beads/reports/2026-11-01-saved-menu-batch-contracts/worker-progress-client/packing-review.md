# Saved Menu Worker Progress Client Evidence Checker Review

## Scope And Pins

Static review of the portable, data-only evidence checker and its pinned inputs. I applied the code-simplification, security-and-hardening, and performance-optimization references. The checker has not been executed; this is not a publication or origin-authentication result.

| File | SHA-256 |
| --- | --- |
| `work/verify-saved-menu-worker-progress-client-evidence.mjs` | `a12ebbdcd20491e8d29c091a0eddb7723618889c4493ffd0612473b04ca79fb9` |
| `work/saved-menu-worker-progress-client-inventory-01/index.json` | `c3ab2ed19a4f93a0f56da11fa3c724131ccadd769b3fe2cde47ddea6881515cc` |
| `work/saved-menu-worker-progress-client-report.md` | `6a2357949aec1866ab2c8cd658c2ce6727f99ee9b99d251ee54162bdbd201130` |
| `work/saved-menu-worker-progress-client-origin-verification.json` | `30807af8f28c441f3ba63c395eb154dfc5cc2a48187f5c76e42197409a3b7181` |

The inventory records nine proof roots, 115 files totaling 813,634 bytes, and 29 original API returns. The report records the separate pure server/client and real-writer checks and keeps product, transport, worker, performance, and full-goal completion false.

## Historical Static Findings

1. **[P2] Original API return joins did not constrain the receipt names or terminal return shape — fixed before execution.** The first checker draft accepted any unique receipt basenames present under a root and only required the postflight receipt on the last two roots. A different leaf could therefore be counted as an original API return, and a return with a live session or invalid output shape could pass that join. The final checker requires the exact three- or four-name set and validates terminal chunk ID, exit code, no `session_id`, bounded text output, and byte equality with the archived receipt (`work/verify-saved-menu-worker-progress-client-evidence.mjs`, lines 554–565). It still requires external execution-origin authentication; these checks do not prove that the recorded tool call actually ran.

2. **[P2] Recorded test-title and warning summaries could disagree with the captured output — fixed before execution.** The first draft checked only title-array lengths and the warning flag’s type/count. The final checker derives passed and failed title sets from TAP output, compares them with the recorded sets, correlates the historical unhandled-rejection flag to its output, and rejects warning/truncation markers in the final run (lines 160–166, 458–472, 586–590). This validates internal consistency; it does not establish the external origin of the TAP output.

The final archive-set contract is now explicit: 147 logical names, covering 115 artifacts, 10 inventory files, 9 original-API documents, the 12 required tools/report/review files, and the single named checker draft. The exact-set assertion is at lines 53 and 575–578. The draft allowance is intentional for this checkpoint and is not a wildcard for arbitrary extra paths.

## Current Review

**Current findings: 0. Product findings: 0.** The final source addresses both static findings before any checker execution. The checker uses a single bounded read path for the two report-directory inputs: it requires canonical, user-owned, non-group/world-writable regular files; opens with no-follow/nonblocking flags; checks full file and directory identities before and after reads; streams in 64 KiB chunks with a one-byte growth check; and preserves read plus close failures. It bounds the index, compressed payload, decompressed payload, per-file size, total decoded bytes, and file count before parsing or decoding.

The payload is treated as data. Logical archive paths are validated but never resolved against their historical `originPath` values; archived source files and test output are parsed or hashed, never imported, extracted, or executed. Exact archive, inventory, artifact, and original-API namespaces are checked, along with the frozen-source copies, the 29 receipt byte joins, historical test totals, fixture cleanup counts, and the final 37/37 result.

`checksPassed` is treated as packer metadata rather than terminal authority. Publication must separately authenticate the actual packer return and execution origin. `origin/verification.json` is carried as inert evidence; this portable checker does not authenticate that attestation on its own. The actual packed archive and portable checker have not yet been executed or published.

## Verification Limits

The checker was reviewed statically only; I did not run it, the packer, tests, or any archived code. Its internal consistency checks cannot authenticate the original tool-return source, current filesystem custody, or the actual packer process. Those require the separate saved origin verification and an independently captured successful packer terminal result. The prepublication archive/config/assembler are outside this review.

**Verdict:** No remaining static finding for the checker’s stated data-only contract. Publication remains unverified until the final archive is assembled and the portable checker is run against it with separately authenticated tool results. All three review references were applied.
