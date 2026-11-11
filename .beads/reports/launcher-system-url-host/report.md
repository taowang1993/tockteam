# Native Command-Link Host Integration

An opt-in route now sends the fixed first-party command link to the original already-running private app through the separate macOS helper. The default proof route remains synthetic and cannot be mistaken for a native receipt. Native mode requires both pinned helper-proof fields, explicit operator opt-in and the existing single disposable open-url scene.

The host arms an observational Main listener, captures native target/parent birth times with inspect, rechecks the original app handle and current parent/group witness, delivers once, waits for exactly one event, runs the existing command view/Back flow, then verifies the event count again and disposes only its nonce-owned listener. The helper runs use canonical owned ChildProcess handles, bounded stdin/output and timeouts, and completed group retirement before returning. Manifest and source reads are bounded and identity-checked; only the exact three first-party native source paths are accepted.

Actual verification:

- Mode validator: retained RED 5 pass/2 fail against a refusal stub; final 7 pass. The intermediate missing-import failure is retained.
- Host: retained stub RED 18 failures. Authenticated Main receipt regression: 5 pass/1 fail before adding succeeded:true. Lost arm-response regression: 1 expected failure, then passing after cleanup was moved before the await.
- Initial integrated suite: 130 pass/0 skip/0 fail, including existing packaged-proof regressions. After review fixes: 34 focused tests pass; 4 additional public file-IO helper-pin checks pass. Do not add these overlapping counts to the separate 6,954-test source gate.
- Full TypeScript noEmit exited0 after all TypeScript edits; the retained log is empty. Later review fixes affect JavaScript only. Syntax is exercised by the final focused runs.
- Standalone universal helper linked successfully, 125,152 bytes, SHA a7b76a5a0b47c31688fa56493d2ccc294b50471cb6df55cfb8a758ad08b8718b; compiler retired. It has not been executed. Build uses the existing Apple toolchain resolver (CLT selected); the retained native report separately identifies the pinned-Xcode offline test. No fixed-Xcode claim applies to this linked helper.

Commands use /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap with tests/raycast-system-url-delivery-{host,mode,observer,helper-pins}.test.*. The integrated run additionally selected tests/raycast-packaged-desktop-proof.test.ts. TypeScript command: pinned Node node_modules/typescript/bin/tsc --noEmit.

All three review references were applied by Root and the independent reviewer. Confirmed findings: 3 preparation findings, all fixed; 0 product findings.

1. [P2] A lost Main arm acknowledgement could skip disposal after the listener was installed. Affected path: scripts/raycast-system-url-delivery-host.mjs. Fixed by recording the arm attempt before awaiting the response; actual RED/GREEN verifies exact-nonce cleanup without a send.
2. [P2] The manifest source list accepted arbitrary paths and used unbounded reads. Affected path: scripts/raycast-system-url-delivery-host.mjs. Fixed by exact first-party path/schema checks and bounded descriptor reads before/after compilation and at use; four IO checks include a nonexistent canary and changed helper bytes.
3. [P2] The observer snapshot omitted the succeeded field required by the existing authenticated Main evaluator. Affected paths: scripts/raycast-system-url-delivery-proof.mjs and .d.mts. Fixed with a behavioral receipt regression; the earlier observer behavior and product listener remain intact.

The initial green attempt retained a draft expectation of one observer poll; it was corrected for asynchronous native delivery. The helper-pin draft was corrected before execution to use the actual root identity array and canonical temporary paths. These are fixture corrections, not native success evidence.

Unverified: real helper inspect/deliver, live TCC outcome, actual Electron event and target command correlation, LaunchServices registration/default routing, and whole-goal acceptance. No app, native helper, account or Keychain action ran during this preparation. The next check uses the existing October26 own inactive-app permission and background app-scoped rule; it grants no foreground/global/user-app/default-handler authority. OAuth still separately requires its pending public ID and fresh immediate approval.
