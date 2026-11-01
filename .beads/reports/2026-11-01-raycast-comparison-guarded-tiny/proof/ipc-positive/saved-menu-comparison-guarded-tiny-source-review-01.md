# Guarded Tiny Harness Source Review

## Scope

I reviewed the current guarded factory, its original factory, the constructor tests, the pure Promise observer, the public harness disposal contract, and the bounded fixture receipt helper. The current source is saved-menu-comparison-guarded-tiny-harness.mjs (20,956 bytes, SHA-256 3c89703cfe45ad914bf8781aabaa9dbb83c32842e2096052b5950091fb954c6f). The comparison factory it wraps is unchanged (saved-menu-comparison-harness.mjs, SHA-256 02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda).

The current tests cover constructor validation only: saved-menu-comparison-guarded-tiny-constructor.test.mjs (886 bytes, SHA-256 c0626aa964cbccbea8cb5709bec08fd78ceafedb7def83dfad1cd85c1e2422bd) and saved-menu-comparison-guarded-tiny-constructor-boundaries.test.mjs (3,892 bytes, SHA-256 c87356ff518de1fa6970dd5003266041253c3962b5ca3eca655c0af4b2b15c99). The saved constructor-boundary run c83926 passed 8/8 against this source. Its frozen manifest confirms it used synthetic ports and created no fixture. The tests verify the controls are rejected or accepted without invoking them; they do not call setup, runParity, runCase, or the injected control callbacks.

## Findings

1. **[P2] Add behavior coverage for the new control-forwarding path — saved-menu-comparison-guarded-tiny-harness.mjs:69-80, 191-194.** The new callControl path forwards sample, now, and ensureCurrent, validates their synchronous return shapes, observes ordinary native Promise rejections, and gates calls on active work/disposal state. The saved 8/8 suite only constructs the factory and asserts callback counts remain zero. A regression could therefore skip or misroute resource checks, accept a bad callback result, or lose the intended rejection observation while all current tests still pass. Add a controlled lifecycle test that invokes the callbacks during setup/parity/case work and checks receiver, arguments, return validation, thrown-value preservation, rejected-Promise handling, and disposal refusal while work is active. This is a verification finding for the new private adapter, not a confirmed product defect.

**Counts:** 1 current verification finding; 0 confirmed source-correctness findings; 0 product findings. The current source's callback-forwarding behavior has not yet been exercised by a saved test.

## Review Perspectives

- **Simplification:** The small callControl helper centralizes the synchronous-port and active-work policy, which is clearer than repeating it at each call site. The factory remains a single bounded lifecycle owner; I found no behavior-preserving structural simplification that would remove meaningful state.
- **Security and hardening:** The input object is checked as plain own data before callback extraction; proxies, accessors, async functions, generators, and async generators are refused. Callback invocation preserves the supplied receiver. These checks define a shape boundary, not a sandbox: ordinary first-party callbacks can still perform arbitrary side effects or schedule work while returning undefined. The caller must supply trusted callbacks and own their lifecycle. Fixture deletion remains conditioned on the acknowledged root, complete prior receipt, drained/restored witness, restored bindings, disposed harness, and closed menus; uncertain state is preserved.
- **Performance:** The added checks are bounded by the fixed 9-button / 12-run harness. The fixed observer values and Node hashing/thread counters remain synthetic, so this source provides no timing or performance result.

## Verification Limits

No code or test was executed during this review. The saved 8/8 result proves constructor-boundary behavior only. It does not verify the new callback-forwarding path or actual setup. The current source has not yet been tested through the public harness with the new controls, and it provides no evidence of real clock/resource measurements, native-addon loading, or benchmark gain. A separate caller and launch review is required before any setup/child integration attempt. This review does not grant launch approval or close the broader comparison task.

All three review references were applied: code simplification, security and hardening, and performance optimization.

