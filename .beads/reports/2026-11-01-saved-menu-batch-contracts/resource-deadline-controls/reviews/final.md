# Saved Menu Synchronous Boundary Controls Review

## Result

**Current confirmed findings: 0.** The shared Promise observer resolves the earlier rejected-Promise P2 for the supported synchronous first-party ports: declared async callbacks are refused before invocation, and ordinary same-realm native Promise results are refused synchronously while their rejection is observed. This is a review of the fake-resource and fake-clock controls only, not a driver or launch GO.

## Reviewed source pins

- Shared Promise observer `work/saved-menu-snapshot-port-promises.mjs`: SHA-256 `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d`.
- Resource boundary `work/saved-menu-snapshot-resources.mjs`: SHA-256 `c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28`.
- Deadline/work-admission boundary `work/saved-menu-snapshot-deadlines.mjs`: SHA-256 `edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21`.
- Existing resource, boundary, Promise-protocol, deadline, and deadline-Promise tests are frozen in `work/saved-menu-boundaries-coverage-01.noindex/frozen.json` with their respective source hashes.

## Correctness and design review

The shared observer keeps one frozen status object, detects actual Promise objects using `util.types`, and does not inspect `.then` on ordinary records, proxies, or thenables. For a same-realm native Promise it checks the prototype, constructor data descriptor, and unchanged native species descriptor before applying the captured intrinsic `Promise.prototype.then`. The observer callbacks return `undefined`, so a fulfilled value is discarded without being re-assimilated. A rejection updates the frozen status record with its original reason; it does not change the synchronous refusal path.

Both consuming boundaries preserve their preexisting behavior around that observer. The resource helper still validates the ten scalar fields, copies values into immutable records, enforces the same thresholds, records and latches the first refusal, and exposes no OS reader. The deadline helper still validates a synchronous monotonic-clock port, applies a 45-minute setup and 60-minute overall budget from the original start reading, latches backwards/invalid/expired readings, and requires `completeSetup()` to pass the setup check. Its comment and interface keep cleanup outside the admission guard.

The extraction is a useful simplification: the descriptor-checked Promise logic is shared rather than duplicated in the resource and deadline implementations. The division between the shared Promise observer and each policy boundary is coherent because the observers handle the common failure protocol while each boundary keeps its distinct record, thresholds, and latching semantics.

## Saved verification reviewed

The final frozen combined selector receipt `work/saved-menu-boundaries-coverage-01.noindex/exec-result.json` (SHA-256 `761ed0a53c9de8d8078ad0b6b5372db8a2f41a7acfbdff029c8f1795b96dc861`) records 25/25 passed, zero failed/skipped/cancelled. It uses fake numeric resource and clock ports; the manifest explicitly records no actual host resource read, host clock/job run, addon load, large fixture, or actor custody.

The shared Promise-observer clock control preserves its genuine RED/GREEN history: `a37522` exit 1 observed the injected unhandled rejection; `b7c3b8` exit 0 recorded zero unhandled rejections and retained the original reason with one clock read. The final combined frozen manifest pins the exact same three source bytes for that earlier clock control. The current resource CLI receipt `d5619d` also records zero unhandled rejections and retained reason with one read. These receipts were inspected, not rerun.

## Limits and open gates

- Only same-realm ordinary native Promises with the expected constructor and species are observed. Altered, subclassed, and cross-realm Promise shapes are refused but their later rejection is not observed. This is an explicit limitation, not universal Promise containment; actual ports must remain trusted and synchronous.
- The observer stores the original rejection reason object by reference in a one-slot status record. Its object graph is not size-bounded. The current first-party resource and clock ports are expected to return scalar/resource values synchronously and not use that path.
- The resource helper’s thresholds do not prove host availability or disk sufficiency. No real collector, filesystem mapping, or placement cadence is reviewed.
- The deadline constants and fake-clock checks do not prove actual job duration or cleanup placement. Cleanup must run after refusal outside the guard, and the eventual driver must keep the guard alive across all required work without resetting the overall deadline.
- No actor/process custody, owner/fixture setup, real resource/clock sampling, native load, large fixture, benchmark, or end-to-end comparator instrumentation is covered here.

## Review references applied

- **Code simplification:** the common observer removes duplicated Promise protocol logic while keeping resource and deadline policy separate.
- **Security and hardening:** accessor/proxy/thenable getters are not invoked; only verified ordinary native Promises use the captured intrinsic. Unsupported Promise shapes remain explicitly outside the containment guarantee.
- **Performance optimization:** no performance claim is made. These controls use fake ports; the actual synchronous reader/clock cost and sampling placement have not been measured.

This was a source and saved-receipt review only. I did not execute selectors, load modules, install process-wide rejection handlers, query host resources/processes, run a real clock/job, allocate a fixture, or load native/application code.
