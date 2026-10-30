# Saved-Menu Authentication Diagnostic

The current source improvement remains **3222.951 → 735.324 ms** for the largest uninstrumented pause while restoring 64 saved menus. This diagnostic makes no new product-code change and does not close the performance issue or full compatibility goal.

The accepted replacement trace retains three complete restoration samples with zero dropped method events, hash rows or GC entries. Each final pass uses 192 SHA-256 contexts and hashes **1,073,631,616 bytes**; it records 64 directory opens, 8,256 directory reads and 64 directory closes. There are no subtitle opens in the final pass.

| Sample | Recorded Final Span (ms) | Wrapped Hash Updates (ms) | Bundle-or-Other Opens (ms) | Bundle-or-Other Reads (ms) |
| --- | ---: | ---: | ---: | ---: |
| 1 | 767.863 | 354.993 | 143.982 | 66.121 |
| 2 | 849.746 | 339.127 | 182.747 | 64.826 |
| 3 | 846.696 | 355.029 | 179.473 | 65.685 |

These are instrumented same-machine timings. Wrapped methods include nested work, GC overlaps other timings, and the combined file category includes ancestor validation. The columns are not disjoint costs. They identify hashing and defensive file reads as substantial work; they do not establish a safe shortcut around current authentication.

Total confirmed findings: **6**, including **1 existing unresolved product finding**, **2 repaired diagnostic findings** and **3 repaired publication findings**. Confirmed new product findings: **0**.

1. **P2 — Authentication for 64 saved menus still pauses the host.** Path: `src/user-raycast-desktop-menus.ts`. The prior uninstrumented maximum is 735.324 ms. Fresh full-byte, namespace, trust and saved-state checks remain intact; the issue is open.
2. **P2 — The initial GC observer rescanned all events.** Path: `trace-saved-roster-io-v4-sanity-version-20261030.mjs`. Review caught avoidable profiler work before maximum execution. Incremental windows now restrict each lookup to at most six sample/phase windows. Fixed and reviewed.
3. **P2 — Publication could expose partial files.** Complete artifact and output directories are now prepared and verified before rename. The ledger uses an atomic replacement guarded by its original hash; a prepared journal supports recovery, and output publication is reported separately. Fixed before execution.
4. **P2 — The analyzer receipt followed execution.** The expected analyzer bytes and live Node are now pinned first. Analysis executes those source bytes through stdin and checks both files afterward. Fixed before execution.
5. **P2 — Old-run restoration claims lacked explicit guards.** Both full runs now require three rows with 64 restored and closed controllers and zero runtime/errors. The accepted analyzer explicitly checks 64 directory opens. Fixed before execution.
6. **P3 — The first full trace exceeded its event cap.** Path: `trace-saved-roster-io-v4-first-max-version-20261030.mjs`. It retained 8,192 method rows and dropped 6,433; the strict analyzer rejects it. The raw result and exact driver are preserved. Raising only the cap to 32,768 allowed the replacement maximum to pass with zero drops.

Both full runs used the same functional 3,292,041,188-byte fixture and source 46463044 under execution HEAD 21452d35. Each run restored and closed 64 simulated controllers in every sample with zero runtime/errors. The exact fixture identity and contents were verified and removed; one observed child closed per run, no owned actors remained, and all listed inputs and 205 compiled outputs were unchanged. The small sanity run also cleaned up.

Parent verification and independent read-only review applied all three review references. The independent reviewer did not rerun the benchmark. [proof.json](proof.json) archives both full traces, the smoke, exact driver versions, the accepted input snapshot and reconstructible launch-snapshot deltas, strict rejection/pass results and per-sample counters.

The next delivery step is a fresh build and private Mac package of the source improvement. The current app/build predates source 46463044. Native painting/interaction, image fidelity, real-account, installed and human gates remain open. No cache, native parallel helper, new runtime or authentication shortcut was added. All 37 groups and 131 clauses retain their prior dispositions and false completion flags.
