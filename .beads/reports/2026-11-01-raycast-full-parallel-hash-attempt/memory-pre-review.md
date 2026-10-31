# Near-1-GiB Hash Measurement Pre-Review

Date: 2026-11-01

## Decision

**Conditional GO for a new, separately scoped private CPU measurement.** The saved memory reading makes the proposal plausible; it does not authorize an allocation based on that old snapshot. Before creating a run owner or allocating the corpus, collect fresh staged-Node memory values and skip if any preflight bound fails. Confirmed product findings: **0**. No code, owner, allocation workload, addon, process, or benchmark was run for this review.

I applied all three review references: Code Simplification, Security and Hardening, and Performance Optimization.

## Memory Evidence

The saved Node 24.20.0 inspection (`work/parallel-hash-memory-availability-inspection.json`, SHA-256 `d04592fd2342ce673a279f4f3283cac19211864a189c491656f5522e710d45b5`) records 25,147,293,696 bytes from `process.availableMemory()`, 2,137,341,952 bytes from `os.freemem()`, 68,719,476,736 total bytes, and 44,728,320 bytes RSS. The snapshot is dated 2026-10-31 18:13:36 UTC, so it is feasibility evidence only; the actual run needs a fresh reading.

The Node v24.20.0 documentation marks `process.availableMemory()` stable and describes it as memory still available to the process. Node's implementation forwards to `uv_get_available_memory`. On the exact Darwin libuv source, `uv_get_free_memory()` counts free pages, while `uv_get_available_memory()` counts free, inactive, and purgeable pages. That explains why the two saved numbers differ substantially: about 23.0 GB of inactive/purgeable headroom is included in the available-memory estimate, not in the free-page count. Treat it as reclaimable capacity, not as an allocation reservation. [Node v24.20.0 process API](https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processavailablememory), [Node implementation](https://github.com/nodejs/node/blob/v24.20.0/src/node_process_methods.cc#L235-L238), [Darwin libuv implementation](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/darwin.c#L92-L129).

The proposed thresholds are proportionate for this isolated fixture: at least 4 GiB `availableMemory`, 512 MiB `freemem`, and 8 GiB total before allocation; a corpus bounded to 64 jobs times 17 MiB; and process RSS capped at 2 GiB after fixture creation and between measurement methods. The 64-job cap is 1,140,850,688 bytes (1.0625 GiB) of allowed aggregate span/backing-store budget; expected fixture size should remain below that cap. This is materially bounded against the saved 64 GiB host total and low RSS baseline, while preserving a free-page floor.

One additional preflight is prudent: record `process.constrainedMemory()` too. Node documents that it returns the OS-imposed process limit, or zero if there is no known constraint. If nonzero, apply an explicit policy that leaves headroom for the bounded fixture and the 2 GiB RSS cap; if the constraint is unknown, record that and rely on the available-memory, free-page, and RSS gates rather than claiming a process-specific reservation. [Node v24.20.0 constrained-memory API](https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processconstrainedmemory).

## Conditions for the New Run

- Preserve the old declined 1 GiB attempt and the successful 128 MiB run unchanged. Give this 64-job attempt its own decision, owner, and receipts; do not rewrite the earlier guard or claim the declined attempt timed hashes.
- Reuse only the exact pinned module and existing 89-check receipt. Keep each native call at eight jobs or fewer, the existing 17 MiB/job and 136 MiB call bounds, and at most four joined threads. Keep the 64 large inputs in distinct backing stores, fully touched and resident, with no `Buffer.concat` or duplicate corpus copy.
- Capture available memory, free memory, total memory, process limit where known, and RSS before allocation, after fixture creation, and at method/sample boundaries. Keep the 4 GiB available-memory and 512 MiB free-page floors live after allocation and between methods, alongside the 2 GiB RSS ceiling. If a threshold fails, stop before the next method, preserve all partial timings and telemetry, and mark the run incomplete with the gate false.
- Keep the existing predeclared gate unchanged: native-four median at most 0.60 of Node, each paired native-four sample faster, and maximum native-four batch at most 50 ms. Recompute from the 64-job measurements; do not infer a result from the old 128 MiB ratios.
- Keep the claim limited to resident synthetic SHA-256 throughput. It will not measure file reads, verification/authentication, restoration, UI latency, or product behavior; it will not fix the saved 735.324 ms observation or authorize integration.

The saved 128 MiB decision is `work/parallel-hash-limited-decision.json` (SHA-256 `10766c2a3e804c71acff238dd02db15c9d39716de31344916ef8402c354da326`); its workload and measurement code are pinned as `70497d426d09c7648958beb6c5a95fba0ca6eab4f6adba4ea1d0f12af3fc94c3` and `e385a3acd66d56659e6d34fcec1de3c0717c087076c53eaafa2632b6837ac599`. The prior run remains explicitly limited to eight jobs / approximately 128 MiB.

## Review Perspectives

- **Simplification:** reuse the already checked synchronous native module and keep this as a workload/guard extension. Avoid adding an async worker layer, new addon API, product cache, or filesystem integration for a CPU-only question.
- **Security and hardening:** synthetic in-memory input and a fresh private owner keep the experiment outside user data and product authority. Pin the reused module and tools; enforce corpus, per-job, per-call, unique-backing-store, and thread bounds; preserve actual-child cleanup and terminal receipts; fail closed on resource checks.
- **Performance:** a 64-job resident corpus is a meaningful next scale point after the 8-job result, while the unchanged three-sample balanced gate and per-batch maximum constrain the conclusion. The result is an isolated hash-throughput measurement, not an end-to-end speedup claim.
