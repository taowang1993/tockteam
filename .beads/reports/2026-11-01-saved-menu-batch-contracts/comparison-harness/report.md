# Saved-Menu Comparison Harness

The private comparison harness now composes the reviewed sampler, native-result adapter, real public catalog and saved-menu APIs, and an explicit observer port. The final focused run passed **9/9**: eight lifecycle checks and one small public-API integration check. This is preparation for the full driver; no actual native addon, host resource sampler, benchmark clock, large fixture, or performance comparison ran.

The source checkpoint starts at `67ce75dcc1af6dcd0ce600b7257e08f93282f4e0`. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. The compatibility ledger remains unchanged at 277 entries and 1,057 pins, SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`.

## Behavior and Evidence

The harness requires three successful parity restores before nine measured cases in the fixed rotated order. It retains the original discovery reads, including the absent legacy probe, and authenticates the final IDs afresh through the current single reader or derived batches. It checks saved launch/button metadata and native payload signatures, preserves the final synchronous interval, closes every simulated controller, and verifies that the private emitter clears each submitted jobs/span array. Its native backend validates the exact submitted byte totals and joined-thread statistics; it never loads the addon itself.

The small integration used nine real private installations, ten discovery probes per restore, groups of eight and one, inert throw-if-executed command bodies, and simulated native menus. Its three parity and nine rotated restores closed **108 controllers**, retained distinct UUID generations and matching payloads, emitted **96 fake resource events**, read a manual clock **48 times**, and made **8 Node SHA-256 calls through the fake native port**. The 115,356-byte fixture matched its complete receipt and was removed; an independent filesystem check confirmed absence.

The final run used staged Node 24.20.0 / ABI 137 with `--test --test-concurrency=4` and exactly these selectors under `work/saved-menu-comparison-harness-cycle-02-green.noindex/`: `saved-menu-comparison-harness-boundaries.test.mjs` and `saved-menu-comparison-harness-public-api.test.mjs`. Actual receipt `3a84bd` exited 0, with nine passing and zero failed, skipped, or cancelled checks. Final source SHA-256 is `02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda`; the two test hashes are `33de9ad5e3da464a446b68128a0d99e8bba10f9a4207726c9b26982d6248d032` and `2bfad304af76d937bd7e872b1e31ff8f78802f97930720a5c8150e3760cba7e1`.

Two genuine RED/GREEN sequences are preserved. Stub run `6b2047` failed the missing parity-result assertion, then `79b19d` passed the same public-API test. Boundary run `6b8eea` passed seven checks and failed the guard's missing synchronous-return requirement; final `3a84bd` passed those same eight checks and the unchanged public-API selector. The four saved runs total 19 historical checks, 17 passing and two failing; that history is not presented as one passing gate. The original unexecuted test draft is included.

## Findings

**Four confirmed private-tooling findings, all fixed; zero current findings and zero product findings.** The first three were corrected before the first integration execution.

1. **[P2, fixed] The draft fake native result had an extra field.** `saved-menu-comparison-harness-public-api-draft-01.test.mjs` returned `jobCount` in the raw result, conflicting with the adapter's exact seven-field contract. The final test keeps that field only in separately observed metadata.
2. **[P2, fixed] The draft counting ports replaced harness ports.** The same draft bypassed the harness's own native-controller and runtime counters. The final test forwards every port and independently observes catalog reads, native payloads, generations, and closes.
3. **[P2, fixed] A disposal error could skip fixture cleanup.** The same draft had sequential cleanup without error isolation. The final test preserves the primary failure, attempts all owned cleanup, and removes files only after matching the complete receipt.
4. **[P2, fixed] A Promise-returning currency guard was accepted.** The first harness implementation discarded the guard's return. The reproduced boundary failure is preserved. The final harness requires synchronous `undefined`, observes ordinary native-Promise rejection through the existing helper, and fences later cases while retaining zero-valued errors and cleanup failures.

The independent source/test review applied code simplification, security and hardening, and performance optimization. It is archived separately. Root independently checked all 43 inventory inputs and four root sets and matched 11 saved execution/freeze/preflight records byte-for-byte to the original actual API returns (`88c55f`, exit 0). The earlier successful verification's tool display was truncated; both returns are preserved. Source pins and checksums establish saved-byte consistency; authenticating the execution origin remains external to an offline archive.

## Limits and Continuation

The observer is still a fake port in this integration test; the separately characterized original observer has not yet been connected to real timing in the full worker. Native statistics here are generated by a synchronous Node hash stub, so they do not prove real threads or addon behavior. The unit lifecycle fixtures do not replace the separate real public-API selector.

Final snapshot metadata hashing and sampling are synchronous instrumentation included in any future end-to-end measurement for every comparator. Kernel spans retain their different diagnostic meanings and must not be compared across comparators. No guessed overhead is subtracted, and no comparison with the old uninstrumented 735.324 ms observation is claimed.

The fixed large-fixture recipe, worker, real-resource/clock binding, actor custody, progress/deadline integration, and separate implementation/launch review remain unfinished. No large launch GO is granted. `.9.2.3`, its performance parents, the 37 groups / 131 clauses / three exclusions plus approved extras, and the full goal remain open. All performance, material-gain, requirement-audit, and full-goal completion flags remain false.
