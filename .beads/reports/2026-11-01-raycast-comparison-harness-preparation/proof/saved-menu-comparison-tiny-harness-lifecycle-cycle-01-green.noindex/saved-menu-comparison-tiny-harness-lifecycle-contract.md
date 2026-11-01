# Tiny Harness Controlled Lifecycle Contract

This profile isolates the setup/dispose ordering finding in the private tiny-harness module. It exercises the actual reviewed module body through explicit injected in-memory ports. It does not import or run the module's real filesystem, witness, public catalog, harness, emitter, package or native dependencies.

## Controlled Regression

The test reads its frozen local module copy as source text, verifies and removes the exact ten static imports, replaces every one of the five dynamic import expressions with an asserted injected loadModule call, and asserts that no import expression remains. It evaluates that unchanged remaining body with explicit fake filesystem, namespace, process, UUID, fixture capture/removal, witness, emitter and harness ports. Real Node assert, path, URL, crypto and native Promise utilities may be used; they do not load application code. The real filesystem is used only to read the pinned source file. Global filesystem objects, environment and process state are never patched.

The fake filesystem is a bounded Map containing one fake parent and the module's two empty fake directories. The fake witness reports zero live descriptors, handles and filesystem operations. A native Promise gate pauses setup at its first dynamic catalog import, after the actual body has created and captured its known fake root/private-src receipt. While that higher-level setup Promise is pending, the test calls dispose and captures its result, removal calls, restoration calls and exact fake-map state.

The required behavior is explicit disposal refusal before any restore/removal or fake mutation. The test then rejects the import gate with an original sentinel Error, awaits the same setup rejection by identity, and disposes after setup has settled. It requires final fake cleanup before asserting the first-dispose oracle. Against the current unguarded 1ae26649 module, the expected RED is that disposal instead fulfills, restores and removes the fake root while setup remains pending. This is a real behavioral oracle on the module body, not a source-pattern-only test or a real filesystem race.

## Exact Launch Boundary

- Source head c7498be137acd4165ef904db46d8e3daba71e67b; product e78fb59dd37f3c8fab007af59a57cff6dcfd633f and ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 unchanged.
- Freeze the module, one exact test, this contract, helper, source finding as historical data, fresh controlled-launch review and freezer into a new private seven-source proof root. Pin runtime, helper and original/copied source identities and hashes before execution.
- Run only saved-menu-comparison-tiny-harness-lifecycle.test.mjs using staged Node v24.20.0, --test and --test-concurrency=4, clean env -i with HOME preserved and compilation cache disabled. The test has a 10-second deadline.
- Do not run the actual tiny harness or real-IPC primary. Do not create any application fixture, child process, native addon, package module, GUI or account action. Synthetic paths and identifiers are data only and must never be queried through OS/process APIs.
- Preserve the exact terminal result and read-only source postflight, then save original tool-return records. Any source-extraction or port mismatch is a fixture error, not a valid RED. Do not retry automatically.

## Guard and Evidence Limits

Only after a genuine controlled RED is preserved may Root add the lifecycle guard. The same test must then pass under its separately reviewed frozen source profile. Disposal must refuse while higher-level setup or harness work is active, and remain available after success or rejection has settled. The module must preserve the original rejection and its prior known receipt. No failure-time inventory adoption is allowed.

A controlled pass demonstrates this injected-port ordering property only. It does not establish actual public setup, filesystem hooks, controller cleanup, child IPC, package admission, native behavior, host resources, benchmark timing, cleanup authority or full-goal acceptance. The real harness integration still requires a separate concrete source and launch review, including dependency pins. All seven assessment controls, .3.7, parent comparison driver, the 735.324 ms issue and the full 37-group/131-clause goal remain open.
