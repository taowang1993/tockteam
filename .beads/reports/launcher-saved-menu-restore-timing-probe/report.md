# Private Saved Menu Restore Timing Probe

The six staged-Node checks passed at source checkpoint 2fb471ae. The deliberate baseline failure reached the recorder’s `invalid` status where the test expected `complete`. The implemented recorder then passed the deterministic exclusive-time and observer-fault checks.

| Public Restore Case | Restore Result | Simulated Controllers |
| --- | --- | --- |
| Both installs authenticate | `true` | Two published, each closed once |
| Later install changes after discovery | `false` | Zero published |
| Currentness is revoked by the first update | `false` | One published, retained until explicit close |
| Recorder reaches its span limit | `true` | Two published, each closed once |

The complete fixture traced two catalog calls, two checked file walks, two digests, and the nested ownership, trust, state, and publication intervals. The exclusive times partitioned the final span. In the late-rejection fixture, the first snapshot passed namespace validation and the later snapshot failed authentication after the one same-length command-byte change. The observer error invalidated timing evidence while the ordinary restore outcome remained intact.

The emitter copied exactly the desktop restore controller, catalog and installation modules under each owned root. The file reader, file-mode class and remaining dependencies came from the canonical source graph. The final restore section stayed synchronous. All four fixture roots were removed using their exact receipts. The product tree stayed clean.

The run exited 0 with six passes. The result wrapper initially assumed test-file argument order, while the test runner registered the fixture first. The preserved transcript and corrected verdict record the exact test membership and all four removals from the same execution.

The fixtures used two synthetic installs and simulated native ports. The elapsed times in the test transcript describe the harness. The next measurement uses the same checked read and digest instrumentation on the 64-menu roster, with a fresh resource and custody scope. Electron main and real controller publication still require isolated verification.
