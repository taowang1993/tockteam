# Saved Menu Restore With Size-Based Scheduling

The native reader now starts larger bundles first and lets each lane take another job when it finishes. It uses up to four lanes for ordinary batches. Full eight-job batches with at least 12 MiB in each job use eight lanes on hosts reporting at least 16 hardware threads. Each job still hashes every file with the original SHA-256 framing and returns its original result slot. Main checks the complete roster before publishing in the same turn.

## Signed Mac Comparison

One launch of each signed arm64 package restored and closed the same 64 native placeholder buttons. Both used the same Main code, measurement module and private fixture. The native addon was the only changed file in the app archive. The figures are from one before-and-after pair. [Baseline](evidence/baseline-terminal.json) · [Candidate](evidence/candidate-terminal.json) · [Archive Comparison](evidence/package-comparison.json)

| Measure | Before | After |
| --- | ---: | ---: |
| Restore Wall Time | 1633.51 ms | 1644.73 ms |
| Final Synchronous Interval | 372.56 ms | 347.95 ms |
| Native Checked Reads and Digests | 146.72 ms | 113.36 ms |
| Native Publication | 116.21 ms | 122.33 ms |
| Native Updates Within Publication | 111.01 ms | 116.35 ms |
| Largest Event-Loop Gap Through Teardown | 400.15 ms | 400.67 ms |

The native reader was 33.37 ms faster, and the final synchronous interval was 24.61 ms shorter. The largest event-loop gap stayed near 400 ms. Restore wall time was about 1.64 seconds in both runs. The next measurement needs to locate the maximum gap relative to discovery, final validation, native updates and teardown.

The 64 placeholder wires matched, and each native button closed once. The app and worker exited normally in both runs. The monitored Launcher recorded no errors or failed requests, zero focused proof windows and no remaining owned processes. Both runs matched 15,381 protected files. The Desktop log recorded the previously observed handled TockTutor IPC rejection. This proof used an inactive private profile and inert inputs. [Comparison Receipt](evidence/paired-signed-run.json)

## Reader Regression

The staged Node comparison used the previous signed addon and the exact new reader source. Twelve alternating rounds per workload reduced median verified-reader time from 19.76 ms to 15.55 ms on a mixed batch and 20.89 ms to 17.18 ms on eight near-limit bundles. The unchanged reader failed the same improvement checks. All six current workloads passed. Changing one file mode refused its original slot in both versions, and the other slots matched.

The eight-lane path uses more kernel CPU on large batches. In the near-limit staged workload the median rose from 26.44 ms to 55.24 ms per batch. The smaller workloads retained four lanes. [Attribution](evidence/work-order.json) · [Failing Baseline](evidence/reader-red.json) · [Passing Reader](evidence/reader-green.json)

The universal addon compiled for arm64 and x86_64. Runtime testing used arm64. All 160 focused tests and type checking passed, with eight opt-in tests skipped. Review applied the simplification, security and performance references. Its request for representative signed data is covered by this pair. The remaining synchronous pause, installed-release, provider, native interaction and human acceptance stay open. [Verification](evidence/verification.json) · [Universal Build](evidence/universal-addon.json)
