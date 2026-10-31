# Saved-Menu Snapshot Lifecycle Controls

The private lifecycle control now keeps admission, work, actor shutdown, fixture removal and checkpoint acknowledgment in a fixed order. Ten injected-port controls passed, followed by six separate small filesystem composition controls. All 12 private test roots were removed. Actual child custody remains the next preparation gate under `tockteam-qwzg.8.13.8.1.9.2.2`.

The 735.324 ms product pause remains unresolved. The full 37 groups, 131 clauses, three exclusions and approved extra controls remain incomplete. Product source stays at `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the inherited ledger stays at 277 verification entries and 1,057 source pins, SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`.

## Lifecycle Contract

`runSnapshotLifecycle` captures five own data-function ports before its first await: `admit`, `work`, `stopActors`, `removeFixture` and `checkpoint`. The input must be a plain exact-shape record. Accessors, proxies and generator functions are refused before any port call. Trusted asynchronous ports are allowed and awaited, with their original receiver retained.

Admission and checkpoint acknowledgments must be exactly true. A refused admission prevents work. Actor shutdown always runs outside the failed admission/checkpoint gate. Fixture removal is attempted only after actor shutdown is positively confirmed. A checkpoint failure permanently suppresses later checkpoint attempts while cleanup continues.

Success requires completed work, confirmed actor shutdown, confirmed fixture removal, a terminal evidence acknowledgment and no failures. Distinct original errors remain in order, including errors with identical names/messages. Raw causes are retained by reference in non-enumerable fields; their object graphs are not bounded or frozen.

Checkpoints contain frozen scalar snapshots and `successClaim:false`. A record cannot certify that its own write was acknowledged. The returned outcome sets `terminalEvidenceWritten` only after the checkpoint port acknowledges it. A failed terminal write therefore withholds success even when work and cleanup completed.

These ports are private first-party contracts. The helper does not prove that an actor-stop/removal true value is honest, impose a timeout, cancel a never-settling promise, or grant filesystem deletion authority. The actual driver and outer supervisor must supply those guarantees.

## Runtime Evidence

The staged runtime was Node 24.20.0 arm64, ABI 137, V8 `13.6.233.17-node.53`, already pinned at SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. All new selectors used a minimal environment with HOME preserved, compile cache disabled and `--test-concurrency=4`.

The initial honest API scaffold reached the intended admission assertion: **RED `93307f`, exit 1**. The new lifecycle implementation passed the same exact primary test: **GREEN `af4ad8`, exit 0, 1/1**. No missing-module, syntax or setup failure is counted as RED.

The final standalone lifecycle controls passed **10/10** (`7493ce`, exit 0; zero failed, skipped or cancelled). They cover delayed cleanup/terminal acknowledgments, multiple error retention, checkpoint latching, false/undefined acknowledgments, descriptor/proxy/generator rejection, async ports, captured callbacks and scalar-only evidence. A manual deferred-promise control confirms success stays pending through actor shutdown, fixture removal and terminal acknowledgment.

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 work/saved-menu-lifecycle-coverage-01.noindex/saved-menu-snapshot-lifecycle.test.mjs work/saved-menu-lifecycle-coverage-01.noindex/saved-menu-snapshot-lifecycle-boundaries.test.mjs
```

The subsequent filesystem composition controls passed **6/6** (`43ae18`, exit 0; zero failed, skipped or cancelled). These were a separate command, not one combined 16-test invocation. The tests use the actual existing resource/deadline boundaries and exclusive checkpoint writer/encoder. Resource values, clock readings and actor acknowledgments are synthetic. No actual host resource/clock query or child custody operation occurred in these controls.

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 work/saved-menu-lifecycle-interop-01.noindex/saved-menu-snapshot-lifecycle-interop.test.mjs
```

## Filesystem Composition

The six cases establish these finite behaviors:

1. Successful work receives real exclusive/fsynced checkpoints and reports success after receipt-checked tiny fixture removal.
2. A synthetic low-free-memory value makes the real resource guard refuse work; cleanup and its checkpoints still complete.
3. A synthetic setup-clock expiry during work leaves the deadline guard failed while fixture cleanup and checkpoint writes continue.
4. An existing first checkpoint preserves its original bytes, prevents work and latches the writer; cleanup still completes without retries.
5. Fake actor-stop uncertainty preserves the data fixture and both original work/stop errors. A separate harness receipt removes that fake-actor fixture later.
6. An existing terminal checkpoint preserves its bytes and withholds success after both cleanup steps completed.

Each case creates two fresh mode-0700 flat roots under the frozen private work directory. The harness records expected bytes and file identities only for completed known writes, before any injected fault. Its original receipt is separate from the lifecycle's cleanup decision. The existing pinned roster helper (`0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0`) inventories and removes only a fresh matching receipt, with per-entry/ancestor checks. Unexpected contents, changed identities or incomplete setup are preserved and reported.

The six saved teardown diagnostics confirm **12 roots removed**, containing **28 known files** in total: four data files and 24 progress/owner/sentinel files. They all explicitly record `actualActorCustody:false`. Each complete root was checked below 64 KiB; the diagnostics do not record an aggregate fixture-byte count. This does not establish interruption between a write and its receipt, partial-write/close failure, abrupt-process cleanup, power-loss durability or hostile same-UID race protection.

## Review Findings

**Confirmed findings: 1 historical test-harness P2, resolved before execution; 0 current findings.** The lifecycle helper itself has no confirmed finding. Root and independent review applied code simplification, security/hardening and performance references, and inspected the exact source and saved results.

1. **[P2] Nanosecond file identity was read from ordinary Stats** — preserved `saved-menu-lifecycle-interop-draft-01.mjs`, the known-write identity code. Ordinary `lstatSync` lacks `ctimeNs`, which would have failed fixture setup before lifecycle assertions. The final test uses BigInt stats, compares UID as BigInt and converts mode consistently. Independent review caught this before the first run. The original draft is preserved at SHA-256 `4f817f8c2999302a0cd557e3283b2a4bf343f7b2a402210d712bdd195d42b941`; final test `800b4aa06f2482e7688e8b710ecb32302c55e6f90e6f7df0fbc27b9aef40678c` passed all six controls. This is not a runtime RED, a core-module defect or a product finding.

An initial review wording error was corrected before archival: the lifecycle captures function references, and permits async ports. The corrected initial review is `46ff9f1f847b03aa5c947d92554b0dca3360b07b52edcbab2482341501f02398`. The composition precheck (`4e4306c6…`) approved only these six small controls; the final saved-data review (`e59f4314…`) found zero current issues.

## Remaining Gates

Actual owned-child launch, fresh identity-bound observation, close/stop proof, bounded outer supervision, SecurityAgent monitoring through cleanup and real temporary-root cleanup remain unverified. The next small custody control must retain actual child handles, signal only currently eligible descendants, preserve uncertain custody and complete cleanup before terminal success.

The actual experiment driver must also bind resource samples to its real target volume, preserve failed-boundary diagnostics, enforce sampling cadence and setup/overall deadlines, and retain partial setup safely. It must keep instrumentation equivalent across comparators or explicitly narrow its durability claim. These controls make no end-to-end performance claim.

No new experiment driver, actual child, native addon, large fixture, benchmark, product build/package, app, installed or provider/account verification occurred in this checkpoint. A separate independent launch GO is required before the large comparison. The parent performance and full-goal acceptance remain open.
