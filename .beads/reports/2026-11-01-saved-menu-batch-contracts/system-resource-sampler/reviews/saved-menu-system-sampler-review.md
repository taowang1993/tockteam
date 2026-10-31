# Private Node Resource Sampler Review

## Scope and result

**Confirmed findings: 1.** This is a read-only review of the private Node API sampler and its saved fixtures. It is not product integration, a resource-availability claim, or launch approval. I did not invoke the sampler, query host APIs, or rerun tests.

## Findings

1. **[P2] Capture the process API functions before sampling** — `work/saved-menu-snapshot-system-sampler.mjs:6,44-48`. `const runtime = process` retains the mutable process object, while each sample later resolves `runtime.availableMemory`, `runtime.constrainedMemory`, and `runtime.memoryUsage` dynamically. If a module replaces one of those methods or installs an accessor after this module is imported but before sampling, the sampler can invoke arbitrary code or accept substituted readings instead of the pinned Node functions. Capture and validate the own data-function references once at module initialization, then call them with the original `process` receiver. Add a boundary case that mutates a process-method binding after import and proves the captured implementation is used. Root has accepted this private-tool finding and is addressing it; this is not a product finding.

No other confirmed finding in the reviewed source/test pair.

## Source and saved verification

- Sampler: `work/saved-menu-snapshot-system-sampler.mjs`, SHA-256 `d8e67678326a69ed4026c5f6221ce12713e2c6d07e8a6b755dea3295c402b345`.
- Test: `work/saved-menu-snapshot-system-sampler.test.mjs`, SHA-256 `dac41d0af36a8bcbeb50418fb05a477301998a31ee1f85d8995ec456fa930034`.
- The first focused cycle records RED `5ce90f` (exit 1) for the missing disk-byte mapping and GREEN `740acf` (exit 0, 1/1) for the BigInt `bavail * bsize` conversion.
- The second RED `7d7774` (exit 1) exposed a thrown `statfsSync` failure escaping before completed readings could be returned. Intermediate `d9ab59` (exit 1) is a harness-only stale source-regex assertion, not a sampler regression. The final frozen run `ad576f` (exit 0, 2/2) records the corrected behavior: completed memory values remain available, disk is null, and the original filesystem error is preserved non-enumerably.

The tests use a source-injected fixture. They do not call real process, OS, or filesystem APIs. They cover the disk-byte mapping and one filesystem-failure path; the current two tests do not exercise all independent failures or hostile runtime-method replacement. Luna’s separate boundary-test file is not included in this review.

## Remaining limits

- `directory` is required to be a lexically canonical absolute path, but the sampler does not resolve or pin a real path, device, or filesystem identity. A future driver must prove the sampled path corresponds to the actual workspace/cache volume it intends to use.
- No resource-source provenance, cadence, cross-sample consistency, real host reading, disk-floor enforcement, sampling lifetime, driver integration, child custody, or cleanup behavior is established.
- The saved tests do not establish host capacity, job duration, performance, native-addon behavior, or launch readiness.

## Review references

Applied all three review references: code simplification, security and hardening, and performance optimization. The fixed-field mapping is small and direct; the mutable process-method lookup is the concrete boundary weakness above. No performance conclusion is supported by these fake-only tests.
