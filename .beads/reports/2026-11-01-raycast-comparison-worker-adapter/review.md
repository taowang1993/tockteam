# Saved-Menu Comparison Worker Strict Review

## Scope And Verdict

Applied the code-simplification, security-and-hardening, and performance-optimization review references. Current confirmed findings: **0**; product findings: **0**. The current pure worker adapter and shared row encoder are acceptable for the bounded next step of pure collector design and tests. This is not approval to run a worker, collect filesystem evidence, or launch a native or performance experiment.

Reviewed source pins:

- `work/saved-menu-comparison-worker.mjs` — SHA-256 `450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a`.
- `work/saved-menu-comparison-checkpoints.mjs` — SHA-256 `37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5`.
- Worker tests: `work/saved-menu-comparison-worker.test.mjs` (`789e716c…`) and `work/saved-menu-comparison-worker-boundaries.test.mjs` (`21913931…`).
- Codec tests: `work/saved-menu-comparison-checkpoints.test.mjs` (`30fc7180…`) and `work/saved-menu-comparison-checkpoints-boundaries.test.mjs` (`2e8ccfbd…`).

## Findings

There are no current findings.

### Historical Private-Tool Finding — Fixed

1. **[P2] Bound generator ports bypassed the prior function-shape check — fixed.** In the pre-fix worker, `types.isGeneratorFunction` alone did not reject bound generator and async-generator functions. A bound generator supplied as `runParity` or `request` could return an iterator that `await` treats as an ordinary value, allowing the worker to skip the intended callback work and continue. The final worker also rejects ports whose function prototype matches the current-realm generator or async-generator prototype at `work/saved-menu-comparison-worker.mjs:21-25`. The focused saved RED (`b2c068`, exit 1, 28/29) and GREEN (`144123`, exit 0, 29/29) receipts cover all three ports, bound and double-bound generators, async generators, and ordinary/async bound functions. This is fixed in the reviewed source.

The earlier minimal worker's separate parity omission was fixed before this review slice: the current worker awaits `runParity()` before dispatch. The saved strict tests cover rejection propagation and stopping before cases or progress. That earlier issue is not a current finding.

## Review Notes

The worker captures an exact four-field own-data configuration, rejects accessors, proxies, generators, invalid button counts, and unsupported function shapes before invoking ports. It awaits parity, each before-case request, the case callback, each after-case request, and the final request in order. The dispatcher owns the fixed nine-case rotation; the shared encoder reuses the codec's row validator and emits canonical copied JSON bounded to 4 KiB. Failure tests check that original rejection values, including falsey ones, propagate without later case/progress work. The 9-button case completes the protocol but remains outside the fixed research assessment.

The saved cycle-03 GREEN receipt (`144123`) reports 29/29 tests, with no cancellations, skips, todos, or warnings. The earlier expanded incomplete-worker run (`49d1fb`) reports 21 passes and 6 failures; the bound-function RED (`b2c068`) isolates the missed bound-generator refusal. These are saved results; this review did not rerun tests or import the modules.

The ports are explicitly trusted first-party functions. The worker awaits the trusted client's `request` port but does not independently authenticate its identity or validate its resolved acknowledgement; callers must provide the existing validated progress-client request function. The helper is not a sandbox for hostile callbacks or arbitrary thenables. Its `workerFinished` result denotes completed transcript calls, not filesystem durability, source custody, actor retirement, or fixture cleanup.

The codec and worker tests use an in-memory server/writer and synthetic rows. They do not exercise filesystem collection, an IPC worker, an actual native module, host-resource sampling, or performance. The next collector must separately establish provenance and custody before passing data and controls into the pure assessor; full worker composition and the saved-menu pause remain open.
