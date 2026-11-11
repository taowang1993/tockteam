# Saved Menu Observer Overhead

The previous responsiveness monitor repeatedly scheduled `setImmediate` during cooperative work. Its callbacks were inside the Main thread CPU measurement. An isolated 250 ms timer control confirmed substantial monitor overhead. This explains a measurement bias; it does not establish the product's CPU cost or invalidate the preserved raw results.

Total confirmed findings: **1 benchmark finding, fixed; 0 new product correctness findings**.

1. **[P2] Continuous monitoring adds CPU specifically when the measured work yields.** The old `work/saved-menu-timeline-observer-01.mjs` used 19,308 / 19,555 immediate callbacks and 44.834 / 39.122 ms of thread CPU during two idle waits. The replacement in `scripts/user-raycast-menu-comparison-observer.mjs` retains the first and final Main turns and samples between them every 8 ms. The same waits used two immediate callbacks, 26 timers and 1.135 / 0.598 ms of CPU. Plain waits used 0.210 / 0.137 ms. Every control ended with zero outstanding callbacks. Status: fixed and verified in the isolated control; fresh signed-app performance acceptance remains pending.

The deterministic regression failed on the byte-identical original monitor: 203 clock reads during 200 ms, exceeding the limit of 30. The bounded implementation records 30 reads, including 27 observations. All six final checks passed, covering cadence, synchronous blocking, asynchronous intervals, the final unobserved tail, operation failure and cleanup. Root added the final-tail ordering case and corrected the TypeScript fixture declarations after the first no-emit check reported eight typing errors. Final project TypeScript passed.

Root and independent review applied all three review references. The independent static review reported zero confirmed findings in the final helper, declaration and tests.

Verification commands:

```sh
.stage/node-runtime/bin/node --test --test-concurrency=4 tests/user-raycast-menu-comparison-observer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-observer-cpu.noindex-Sq7qei/measure-overhead.mjs c2df8c70814c466b991b71f9f9f21081e44be58d9213383ac8d8e9f3ecb7f6e2 1a8511a626b7c1c92777a20e14330429b95560336840a3d3be54b1274350983d
```

The control ran on staged Node 24.20.0 with only a 250 ms timer as work. It launched no app and read no extension fixture. The checked-in helper is byte-identical to the measured implementation. The old helper and both failed signed comparisons remain unchanged. The [4 ms comparison](../launcher-cooperative-poll4-mac-comparison/report.md) still records its raw CPU ratio of 1.1874328808 against the unchanged 1.15 limit.

The next comparison must use the same corrected observer for both signed products and retain all original functional, resource, publication and cleanup checks. Its gap samples have an explicit 8 ms cadence. No new product build is needed for this benchmark correction. Performance acceptance and the full 37-group, 131-clause goal, with exactly three exclusions and six adjacent controls, remain open.
