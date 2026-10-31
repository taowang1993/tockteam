# Bounded Parallel Hash Experiment

A private four-thread hash batch reduced the median for eight distinct, memory-resident inputs from **46.6515 ms to 11.248041 ms** in this probe, about **4.15×** the throughput. The maximum four-thread batch was **12.6225 ms**. All measured digests matched the unchanged product digest function.

This is an approximately 128 MiB CPU experiment. **The planned 1 GiB working-set measurement is unverified, the saved-menu restoration maximum remains 735.324 ms, and no product integration is approved or implemented.** The full 37-group / 131-clause objective, three exclusions and approved launcher controls remain unchanged and incomplete. The installed app was not updated.

## Measured Result

| Method | Sample 1 (ms) | Sample 2 (ms) | Sample 3 (ms) | Median (ms) |
|---|---:|---:|---:|---:|
| Node/OpenSSL | 45.016917 | 46.651500 | 46.683875 | 46.651500 |
| Native, One Thread | 45.400375 | 46.343750 | 47.038042 | 46.343750 |
| Native, Four Threads | 11.248041 | 12.622500 | 11.213541 | 11.248041 |

The methods ran in balanced rotating order in one private staged-Node process, with one eight-job batch per method in each of three samples. The workload contained **1,024 synthetic files, 133,706,816 file bytes and 133,730,964 framed bytes** across eight distinct large backing buffers. Four jobs used ordinary framing and four used executable framing; the corresponding span counts were 256 and 385 per job.

Before any timing, the limited decision retained the original gate: four-thread median at most 0.60 of Node, every paired four-thread sample faster, and every four-thread batch at most 50 ms. The measured ratio was **0.24110781003826398**, all three pairs were faster, and the maximum was 12.622499999999945 ms. The limited gate passed. The complete raw numbers are in [the summary](summary.json) and [the exact evidence archive](evidence.json.gz).

Fixture allocation, sorting, mode/domain/header encoding, eight actual `digestFiles()` calls and eight reference checks were outside the timed calls. The data was warmed and resident in memory. Filesystem reads, namespace/trust/state checks, final authentication, menu publication and UI scheduling were not measured. The single-thread medians were similar; this result supports further investigation of independent-job parallelism.

## Boundary and Custody Checks

The disposable C++ module passed **89/89 private checks** before timing. The checks cover exact ordinary/executable/Unicode/binary framing, ordered outputs, edge counts and byte bounds, shared/resizable/detached buffers, sparse/accessor/proxy inputs, metadata getter avoidance, and injected thread-start and hash failures. Every tested error returns no partial digest array after joining its started threads. These are private prototype checks, not a public product regression or a fix for the restoration issue.

Each native call accepts at most eight jobs, 512 spans and 17 MiB per job, 136 MiB total span bytes and 136 MiB of unique full backing-store bytes. It uses at most four native threads, independent SHA-256 contexts and fixed ordinary backing stores pinned through all joins. Workers make no V8, Node-API, JavaScript, filesystem, network, AppKit or Electron calls. The final prototype is pinned to **Node 24.20.0, arm64, module ABI 137 and its exact V8 configuration**; it is not a stable product ABI.

The limited run copied the exact previously checked 80,784-byte module, SHA-256 `394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599`, into a fresh private owner. Its source was SHA-256 `63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad`. The 89-check receipt was reused, not rerun. All six timed native calls reported matching starts and joins, zero pending threads, and 133,824,512 backing-store bytes. The three four-thread calls each reached four active threads.

The successful phases verified **1,057 source pins, 225 distribution entries, 3,428 staged Node-header entries, 1,774 C++-header entries**, the staged Node, selected SDK/toolchain inputs, proof sources and native module before and after. The two failed compiles received separate filesystem-only post-checks before the tools were corrected. The full staged dependency tree and complete Apple SDK/system libraries were not re-inventoried or sealed.

Across all six phase attempts, the saved supervisors record **10 captured actor rows**, actual terminal events, empty remaining/unresolved/unowned arrays, removed temporary roots, preserved `HOME` and no newly observed `SecurityAgent`. Captured rows describe observed ownership; they are not exhaustive global-process proof. All jobs are terminal. No retired process identifiers were queried during analysis or publication. The private evidence roots and compiled copies are retained.

## Preserved Failures

1. **Compile setup:** the first command omitted an explicit SDK root and Clang could not find the C++ `memory` header. It exited 1, created no addon, and cleaned up. The corrected command pins the canonical SDK and C++ include tree.
2. **Prototype registration:** the second compile rejected the Node macro's three-to-four-argument function-pointer cast under `-Werror`. It exited 1, created no addon, and cleaned up. The final source uses the exact four-argument context-aware registration type with a compile-time type check; warnings remain enabled.
3. **Original measurement precondition:** compilation and all 89 checks passed in the third owner, but the unchanged 2 GiB-free guard declined the planned 1 GiB measurement before corpus creation. The addon had initialized; that phase invoked no measurement hashes and produced no timings. A later memory-only inspection is separately recorded and is not reconstructed failure-time telemetry. The smaller probe has a separate decision, owner and 512 MiB pre-allocation floor.

Original commands, stdout/stderr, terminal/cleanup receipts, owner records, executed tool versions and failure post-checks are preserved byte-for-byte in the archive. Historical tools are retained as frozen copies; their original work paths were corrected only after the corresponding attempts were terminal. The evidence pack contains 123 files and retains their raw bytes, including the failed records.

## Review and Remaining Work

**Confirmed product findings in this scope: 1 existing P2; confirmed new product findings: 0.**

1. **P2 — Restoring 64 saved menus still has a substantial pause.** Affected path: `src/user-raycast-desktop-menus.ts`. The existing uninstrumented maximum remains 735.324 ms. This experiment changes no product source and leaves the issue open.

Parent verification and independent read-only review applied all three review references. Independent recomputation found **0 evidence discrepancies**; it did not replay a benchmark or load the addon. See [the saved review](post-review.md). Static review also corrected the creator's exact version check and binding of the reused owner's directory identity before the limited run.

Any product proposal still needs a separate architecture decision, a genuine public failing regression, bounded snapshot retention, currentness/cancellation and failure proof, a portable Host binding, and an unchanged same-tool full restoration measurement. It must preserve fresh full-byte/no-follow/member/namespace/trust/command/state authentication, private all-or-nothing publication, live-menu deduplication and no `await` between final authentication and native publication. This result supplies no authority cache, asynchronous final authentication, second extension runtime or native-reader rewrite.

The ledger adds one finite private-probe entry while preserving all 275 preceding verification values, all source pins, 37 groups, 131 clauses, three exclusions, six invariants and inherited acceptance flags. Full source audit, app/native menu/visual, provider/account, installed, release and human gates remain open. No app, Electron, extension command, provider or GUI operation ran for this probe. The CPU build and unopened private Mac package at the preceding checkpoint remain the current product artifacts.
