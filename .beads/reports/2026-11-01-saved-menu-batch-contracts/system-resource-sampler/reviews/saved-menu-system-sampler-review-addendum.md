# Private Node Resource Sampler Review Addendum

## Finding disposition

**Current confirmed findings: 0.** The P2 in the initial review (`saved-menu-system-sampler-review.md`, SHA-256 `5a6bb4cd737d250e274736bee901b7dbfe8ffe5d87ca65ee60d43dced3d37d57`) is resolved in the final sampler bytes reviewed here. Keep the initial note as historical evidence; this addendum supersedes its current-status conclusion for the sampler.

The sampler now captures and validates own synchronous, non-proxy, non-generator process-method references once during module evaluation, then invokes those saved references with the original process receiver. It also copies the imported filesystem and OS functions into local constants. A later replacement of a process method no longer changes which function is called. The new fixture specifically installs throwing accessors after import and confirms that none run.

## Pins and saved evidence

- Sampler: `work/saved-menu-snapshot-system-sampler.mjs`, SHA-256 `57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed`.
- Primary tests: `work/saved-menu-snapshot-system-sampler.test.mjs`, SHA-256 `eee029cea6fed24da04c80b682db0d56a40d98178df738a953d2109aac735ae5`.
- Boundary tests: `work/saved-menu-snapshot-system-sampler-boundaries.test.mjs`, SHA-256 `e3a294677d66038fec0406d47e420a493cea3633196b3554f6e0106da879e3cf`.
- Final frozen controls: `work/saved-menu-sampler-coverage-01.noindex/exec-result.json`, actual execution `2b043e`, exit 0, 14/14 passed, zero skipped, cancelled, or failed. Its frozen manifest pins all three files above and states that no actual host resource reads, addon load, or large fixture occurred.
- The process-binding defect has a genuine regression pair: `5c5151` exit 1 observed three replacement getter calls; `3e4684` exit 0 passed 3/3 with zero getter calls. The earlier `d9ab59` exit 1 is a harness-only stale-regex failure and is not counted as a product RED. The preceding disk-mapping and independent-failure RED/GREEN history remains in the initial review.

The tests inject fake process, filesystem, and OS bindings before importing the sampler. The final controls exercise descriptor rejection for accessor, inherited, proxy, async, and generator shapes; preserve independent failures; bound diagnostic strings; check `bavail * bsize` and safe-integer limits; and prove the post-import binding mutation is ignored. They do not invoke real host APIs.

## Suitability and remaining limits

The final helper is suitable as the sampling primitive for a later, separately reviewed read-only resource preflight, with a clear import-order condition: import it before any code that could replace Node's process methods. Capturing the references does not prove their identity if they were already changed before import, and this module is not a universal Node-builtin tamper sandbox.

The sampler still accepts a lexically canonical absolute path without resolving or pinning its real path, device, or filesystem identity. The future preflight must bind that path to the actual intended workspace/cache volume. Real API provenance, sampling cadence, policy wiring, driver lifetime, cleanup and child custody, actual launch behavior, and performance remain unverified. No launch GO follows from these small fake-binding controls.

## Review references

Applied all three review references: code simplification, security and hardening, and performance optimization. Capturing fixed query functions is a small direct change that closes the reported mutation path; descriptor checks and post-import mutation coverage support the security boundary. The controls make no performance claim, and the real synchronous sampling cost remains unmeasured.
