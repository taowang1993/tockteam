# Full-Size Hash Measurement Pre-Review

Date: 2026-11-01

## Result

**Confirmed findings in the measurement function: 0.** The frozen measurement function and 64-job workload fit the separately reviewed decision and memory bounds. All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. I statically reviewed the frozen measurement source. Separately, the parent ran an exact-source-pinned control harness that replaces all workload, product digest, native, resource, and clock dependencies with small stubs and exercises control flow; it does not execute the real workload, native addon, or filesystem checkpoint writer.

## Checks

- The decision pins 64 jobs, eight jobs per native batch, eight batches, three balanced samples, and the unchanged gate: native-four median at most 0.60 of Node, each paired sample faster, and maximum native-four batch at most 50 ms. The function checks those parameters against the decision before allocation.
- The workload helper is pinned to 64 unique large payload backing stores with 128 files per job, alternating ordinary and executable framing. Each job is checked for exact payload length and mode, each framed digest is compared with `digestFiles`, and the aggregate file/span limits are checked before timing. Native calls remain at eight jobs or fewer and recheck joined-thread, pending-thread, span-byte and backing-byte bounds.
- Memory snapshots enforce 4 GiB available memory, 512 MiB free pages, 8 GiB total memory, no known nonzero process limit below 4 GiB, and a 2 GiB RSS ceiling before allocation, after fixture creation, after parity, and before/after each method. A zero process constraint is explicitly recorded as unknown rather than reserved memory. The creator must separately provide the decision's fresh pre-owner snapshot.
- The function requires a synchronous checkpoint callback. It checkpoints before allocation, after fixture creation and parity, before/after each method, after each completed or failed batch, and at terminal return. Recoverable fixture, parity, resource-check, batch, or checkpoint errors retain partial sample rows and resource snapshots; early failure leaves completion and gain flags false. The driver must persist returned partial state and fail the phase rather than treating it as a passed run.
- The driver writes each checkpoint to a new exclusive mode-0600 file, limits the sequence to 100 files and each serialized record to 512 KiB, then `fsync`s and closes before returning from the callback. An abrupt exit can leave the current file incomplete or lose the active batch; prior checkpoint files remain the recovery boundary. The inert control harness checks checkpoint callback ordering and failure state, not filesystem durability.
- The timing correction is present: elapsed time is captured immediately after the Node digest loop or native call; native digest-array copying and parity/stat assertions occur outside the timed interval. Each sample's `callMs` sums eight measured batches and excludes checkpoint I/O; `wallMs` includes between-batch checkpoint writes. The gate uses `callMs` and the maximum individual four-thread batch.
- The function measures resident synthetic SHA-256 work only. It does not imply filesystem, restore, UI, installed-app, provider, native-menu, or product integration performance. The existing 128 MiB result and the earlier declined 1 GiB attempt remain distinct and unchanged.

The published Node API and exact Node/Darwin implementation supporting the selected memory counters are linked in the [memory pre-review](parallel-hash-available-memory-pre-review.md). `process.availableMemory()` is stable in Node 24.20; on Darwin, libuv reports free plus inactive and purgeable pages, while `os.freemem()` is free pages only. These remain dynamic estimates and are guarded by repeated reads and an RSS limit.

The parent-run inert control scenarios cover pre-allocation floor refusal, post-fixture RSS refusal, parity mismatch, synthetic native failure, after-method resource failure, a complete stubbed path, a checkpoint callback failure, and terminal-checkpoint failure. They verify partial/incomplete flags and checkpoint callback order, including that a failed terminal checkpoint clears the success flags. Their reported timing and memory values are deliberately synthetic.

## Pins

- Decision: `work/parallel-hash-full-decision.json`, SHA-256 `e2d72d1fe83741c7d8dbbdbec9daf18be92045f389431d3c880ad211a2ee3460`.
- Measurement function: `work/parallel-hash-full-measure.mjs`, SHA-256 `409617da63b1332f36bd6479dfd401dcef3f9d2a74b6795e6191e6f2cb608db1`.
- 64-job workload helper: `work/parallel-hash-workload.mjs`, SHA-256 `b06debac90da0e57de715722d8040cabecee8858274720533d40d479350ec000`.
- Memory decision review: `work/parallel-hash-available-memory-pre-review.md`, SHA-256 `515ecaacdcd4493e0f2cd3350b33586588e78632ebb314051f9b98ec07a085db`.
- Parent-run control harness: `work/parallel-hash-full-control-checks.mjs`, SHA-256 `8dd3358f6df8eaed9d19d66f8ee86a72620727dbdbf2e5f100822ddeb1c5884e`.
- Control receipt: `work/parallel-hash-full-control-checks-result.json`, SHA-256 `3af9c6608b61d8729a0dffa046ea47cfee6defe7408e476fe54d7988c2c4e403`; it records exit 0, eight stubbed scenarios, and a 65-byte control fixture.
- Owner creator: `work/parallel-hash-full-create-owner.mjs`, SHA-256 `a5fbb325f7135e239aa2bb937318be6f524f212f0b3768c0bb3d944fa50622eb`.
- Measurement driver: `work/parallel-hash-full-driver.mjs`, SHA-256 `ba0258aaca725b2479590a225a37ba71fc84ef65a1cffcf04ca8095146c36c69`.
