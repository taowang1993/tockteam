# Saved-Menu Native Read Queue Comparison

One queue of 64 saved bundles reduced median native read and revision-check time by **7.56 ms** across seven near-limit pairs. It added **15.08 ms** on the mixed roster. The queue missed the preset gates of at least 12 ms saved on the near-limit roster and at most 4 ms regression on either other roster. [Samples](result.json)

| Roster | Bytes Hashed per Pass | Eight Batches | One Queue | Median Paired Savings |
| --- | ---: | ---: | ---: | ---: |
| Near Limit | 1,057,301,312 | 102.70 ms | 95.03 ms | 7.56 ms |
| Mixed | 528,831,456 | 74.12 ms | 89.21 ms | −15.08 ms |
| Compact | 361,600 | 44.27 ms | 43.42 ms | 1.00 ms |

Both arms used the same compiled reader, inputs and 127-file plans per bundle. Every measured pass matched all 64 independently framed digests, manifests, icons and revision verdicts. The signed production reader matched on the original batches and rejected the wider queue. The trial accepted 64 jobs and rejected 65. One queue still used eight worker lanes for the near-limit roster. It used four lanes for the mixed roster, while the original grouping gave the four near-limit batches eight lanes each. The mixed queue used less CPU and took longer. The comparison held file plans outside the timed interval. It measures the native reader and its late revision checks with staged Node. [Probe](probe.mjs)

Independent preflight review applied the simplification, security and performance references and found **one confirmed finding**, corrected before the run.

1. **[P2] Partial setup could leave the fixture behind.** A write failure in the original probe could create a file before its identity was recorded. The probe now records the exclusive descriptor's identity before writing and checks the known prefix if the write fails. The injected five-byte partial write was identified and removed before the full setup.

The process exited normally. The fixture contained 16,384 files and 1,057,675,456 bytes. Its full contents and identities matched before removal. The lowest free-memory sample was 5,905,022,976 bytes. This comparison leaves the product on eight-job batches. The next trial targets time spent planning those batches while the native reader is idle. [Resource and Retirement Evidence](result.json)
