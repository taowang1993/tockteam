# Full-Setup Resource Diagnosis

The single full-recipe setup attempt stopped at its unchanged free-memory floor. All 84 saved resource records match the committed evidence: 83 passed, and record 84 refused 465,174,528 bytes (443.625 MiB) against 536,870,912 bytes (512 MiB), a 71,696,384-byte shortfall (68.375 MiB).

Evidence commit: f09efe9e845201abc3d222f17291a94a98790db8. Tracked task: tockteam-qwzg.8.13.8.1.9.2.3.13. Confirmed code findings: 0.

## Saved Measurements

| Metric | First | Last | Minimum | Maximum | Last Minus First |
| --- | ---: | ---: | ---: | ---: | ---: |
| Free System Memory (MiB) | 3271.094 | 443.625 | 443.625 | 3271.094 | -2827.469 |
| Available Memory (GiB) | 24.156 | 23.535 | 23.320 | 24.156 | -0.621 |
| Sampled Process RSS (MiB) | 54.063 | 407.703 | 54.063 | 407.703 | 353.641 |
| V8 Heap Used (MiB) | 6.907 | 32.002 | 6.907 | 43.177 | 25.096 |
| External Memory (MiB) | 2.794 | 32.880 | 2.794 | 84.437 | 30.085 |
| Array Buffers (MiB) | 0.365 | 23.167 | 0.365 | 74.724 | 22.802 |
| Free Disk (GiB) | 459.323 | 457.386 | 457.386 | 459.323 | -1.937 |

All magnitudes use binary units: MiB = 1,048,576 bytes; GiB = 1,073,741,824 bytes. The JSON companion retains exact bytes and all minimum/maximum sample ordinals. RSS, heap, external memory, and array buffers have different or overlapping scopes and must not be added as separate allocations.

The sampled RSS maximum was 427,507,712 bytes (407.703 MiB), below the unchanged 2 GiB limit. Available memory stayed at or above 25,039,405,056 bytes (23.320 GiB), above its separate 4 GiB floor. Constrained memory was zero throughout, retaining the existing unknown-zero interpretation. All total-memory and disk-space checks passed.

## What the APIs Mean

The [Node v24.20.0 process documentation](https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processavailablememory) defines available memory in bytes; its constrained-memory API uses zero for either no constraint or an unknown constraint. The [OS documentation](https://nodejs.org/download/release/v24.20.0/docs/api/os.html#osfreemem) describes free system memory.

The tagged [process bindings](https://github.com/nodejs/node/blob/v24.20.0/src/node_process_methods.cc#L230-L238) and [OS bindings](https://github.com/nodejs/node/blob/v24.20.0/src/node_os.cc#L137-L145) call libuv. The [Darwin implementation](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/darwin.c#L92-L130) calculates free memory from free pages and available memory from free, inactive, and purgeable page counts, multiplied by the page size. Thus a large available reading and a small free reading can coexist.

The probe calls those APIs separately. Subtracting its readings does not provide an atomic measurement of inactive or purgeable pages. The upstream versioned source establishes release semantics; this diagnosis adds no independent authentication of the staged binary build origin.

## What Remains Unresolved

The records contain one before-owner check, one before-fixture check, and 82 setup-current checks, sampled every 128 setup currentness calls (10,496 calls). They have no individual timestamps and do not form a fixed-interval time series. The final setup deadline observation was 68,874.116625 ms and passed its 45-minute budget; it does not timestamp the earlier memory records.

The partial fixture contained 2,012,805,321 bytes in 15,335 files and 163 directories and was removed through its creator witness. Free disk declined by 2,079,965,184 bytes between the first and final saved checks. File bytes and disk-space changes cannot establish how much RAM held filesystem cache or attribute system-wide memory movement to this worker. Neither a process leak nor file caching is established as the cause.

Only seed strides 8, 16, 24, and 32 were emitted. Full setup and the generated-variant stage remained incomplete. No comparison, digest job, native addon load, measurement, or material-gain assessment occurred. The interrupted parent drain remains a rejected outcome, as preserved in the original report.

## Next Review

Review the existing descriptor paths and Darwin documentation to assess a fixture-specific cache policy. A candidate must preserve recipe bytes, exact custody, existing memory floors, and symmetric comparator I/O. Global cache purges, forced garbage collection, floor substitutions, and replay of the spent setup profile remain excluded. No remedy is selected by these saved measurements; any new functional validation, host sampling, native load, or setup attempt needs its own concrete scope and implementation/launch review.

## Verification

The data-only analyzer reads eight bounded, hash-checked evidence files and compares every byte with its Git blob at the evidence commit. It independently recomputes all six resource gates for every saved row, checks the canonical record hash, refusal identity, setup cadence, seed progress, zero comparison ports, and creator cleanup counters. Captured JavaScript is read as text and never imported. No fixture, live resource sampler, observation clock, old process handle, product file, or compatibility ledger is used or changed.

The [original full-setup evidence](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-comparison-full-setup-probe-f09efe9e/report/report.md) remains available. Successful full setup, the performance comparison, and the full 37-group/131-clause goal remain open.
