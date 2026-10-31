# Saved Menu Snapshot Resource Boundary Review Addendum

## Result

**Current confirmed findings: 0.** The P2 finding in the original review (`work/saved-menu-snapshot-resources-review.md`, SHA-256 `c541bb4d81318d6d8ecbdf9df5e4eaa6a109f1faa6911bca0cf5398d5ed90382`) is resolved for the helper's narrow trusted-port contract: declared async readers are rejected before invocation, and a same-realm ordinary native Promise returned by a synchronous callback is observed while the boundary still refuses its value synchronously. This addendum does not claim universal Promise containment or launch readiness.

## Reviewed delta and frozen evidence

- Current helper `work/saved-menu-snapshot-resources.mjs`: SHA-256 `0cd9075d8668f39921c70ba3938636e2c26aa0631fa43be884b1452273a6f2e1`.
- Promise-protocol tests, frozen under `work/saved-menu-resources-coverage-02.noindex/`: SHA-256 `2524c74cfe763b2f7a7b3f765aeec082c0850ef7a4157743f6bc09b59cc36339`.
- Existing main and boundary suites remain pinned at `a5b22b372f4dfbb7dbabaf99711ceb6ec8b9baefecfd97d8aa07d01427a8c7a0` and `ce6f2a03c7cad908bf9f502af4560fd2be1c3d1d9d4a8abbec301cf20ff0ccdb`; scalar progress encoder remains `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`.
- Isolated CLI RED receipt `work/saved-menu-resources-cycle-03-red.noindex/exec-result.json`: chunk `c22d60`, exit 1; it observed the injected rejected reader Promise as unhandled.
- Matching GREEN receipt `work/saved-menu-resources-cycle-03-green.noindex/exec-result.json`: chunk `f5d12d`, exit 0; zero unhandled rejections, original rejection reason retained, exactly one reader invocation.
- Final combined receipt `work/saved-menu-resources-coverage-02.noindex/exec-result.json`: chunk `4aef47`, exit 0, 13/13 passed with no failures, skips, or cancellations. The frozen manifest says no host resource read, addon load, large fixture, host clock/job run, or actor custody was involved.

## Assessment

The helper captures the current Promise intrinsics at module initialization. It rejects declared async reader functions before invoking them. For an actual Promise result, `types.isPromise` gates the Promise-specific branch without reading arbitrary `.then` properties. The observer accepts only a Promise with the captured current-realm Promise prototype, an own/inherited data `constructor` equal to the captured native Promise, and the unchanged native `Symbol.species` getter. It attaches the captured `Promise.prototype.then` via captured `Reflect.apply`; both callbacks return `undefined`, so fulfilled resource values are discarded rather than assimilated. A rejection updates a frozen one-slot `readerRejection()` record, while `check()` synchronously records and throws the same resource refusal and permanently latches the boundary. The raw Promise is never treated as a resource record.

The new tests cover pre-invocation rejection of a declared async function, a rejected ordinary Promise with retained reason and no retry, fulfilled Promise handling with a custom `then` getter on both the Promise and its result, an own constructor getter, a Promise subclass, and an ordinary thenable getter that remains untouched. The isolated CLI RED/GREEN evidence independently confirms the unhandled-rejection failure and its correction. Numeric policy code is otherwise unchanged.

## Explicit limits and remaining gates

- The safe observer intentionally does not attach to altered, subclassed, or cross-realm Promise shapes whose constructor/species behavior cannot be accepted without invoking untrusted accessors. Such shapes receive the synchronous refusal but their eventual rejection is not observed. The guarantee is therefore limited to the expected trusted first-party synchronous reader and same-realm ordinary Promise mistakes; it is not a general Promise sandbox.
- The one-slot rejection record retains the original rejection reason object by reference. The callback is specified as a trusted first-party port; this is not a bound on arbitrary untrusted error graphs.
- The helper exposes fake-port policy only. No actual resource collector, API-to-field mapping, placement/deadline policy, retained boundary lifetime across driver phases, or equivalent comparator instrumentation has been reviewed. No host availability or disk sufficiency claim follows.
- Root replacement, power-loss durability, actor cleanup, driver composition, large fixture, addon load, and performance remain unverified. No launch GO follows from these tests.

## Review references applied

- **Code simplification:** the Promise check is isolated from ordinary record validation; the exact native-Promise constraint avoids assimilating arbitrary thenables. This additional helper is justified by the error-handling boundary it owns.
- **Security and hardening:** async readers are refused before work begins; ordinary Promise results never provide resource authority; proxies and thenable/accessor properties remain untouched. The deliberate unsupported-shape case is called out rather than overclaiming universal containment.
- **Performance optimization:** no performance claim is made. Promise observation is only a failure-containment path, and no host-resource sampling or benchmark was run.

I reviewed source and saved receipts only. I did not execute tests, import the helper, install any process-wide rejection handler, query host resources/processes, or run fixture/native/application/driver code.
