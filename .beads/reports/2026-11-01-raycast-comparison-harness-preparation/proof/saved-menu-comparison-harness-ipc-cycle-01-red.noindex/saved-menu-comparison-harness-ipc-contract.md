# Comparison Harness IPC Baseline Contract

The next finite slice connects the existing comparison harness to the existing comparison worker and parent checkpoint path. This contract currently permits only the initial RED baseline against the unchanged synthetic child. No actual harness integration or public fixture setup is implemented or admitted by this baseline.

## Current Source and Test

The new child saved-menu-comparison-harness-ipc-child.mjs is byte-identical to the completed synthetic child (SHA-256 7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d). It still performs a no-op parity call and emits synthetic 1/1 row observations. The new actor helper reuses the closed IPC lifecycle, changes only the export and child filename, and adds one bounded raw-output diagnostic so original child output and truncation status remain available on failure. Control flow, callback retirement, quiescence and cleanup guards are unchanged.

The primary test retains the real synchronous writer, known-write receipt before later failure, actual pre-ACK readback and full file identity, nineteen correlated ACKs, real child close, listener/TMP retirement, strict collector, false assessment controls and resource-free witness checks. It now expects 7/9 observations from a future injected measure port and a harness contract of three parity cases, nine cases, twelve restores, 108 simulated controllers closed, 96 sample calls, 48 manual clock reads and eight fake native-port calls, with harness disposal and known child-fixture removal. The original source-only draft had contradictory old 1/1 and new 7/9 expectations; that draft is preserved as inert text and the contradiction was corrected before any run. Redundant per-row checks were removed; the complete nine-row assertion remains.

## Exact Baseline Launch

- Current clean source head: c7498be137acd4165ef904db46d8e3daba71e67b. Product e78fb59dd37f3c8fab007af59a57cff6dcfd633f and ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 are unchanged.
- Freeze the 24 required source and contract/review/freezer files into one new private saved-menu-comparison-harness-ipc-cycle-01-red.noindex root, with exact original and copied identities and SHA-256 pins.
- After all freeze and external checks pass and a fresh concrete launch review gives GO, run only saved-menu-comparison-harness-ipc.test.mjs once using staged Node v24.20.0, --test and --test-concurrency=4. The test deadline is 30 seconds.
- Use env -i with HOME preserved, PATH=/usr/bin:/bin, LANG=C, LC_ALL=C, NODE_DISABLE_COMPILE_CACHE=1. The one fresh child receives a separate pinned private TMPDIR/TMP/TEMP.
- Expected behavioral failure: the unchanged synthetic rows contain 1/1 where the new full-row assertion expects 7/9. The test must reach this oracle only after nineteen actual durable checkpoint readbacks and ACKs, actual child close, native callback retirement and TMP removal. The parent fixture must still be removed using its already captured complete known receipt. Preserve the actual failure and cleanup outcome; do not retry automatically.

## Limits and Later Implementation

Existing actor cleanup uses only the live newly spawned child handle, with bounded stop/close waits and no process-table or saved PID queries. Registered quiescence, witness drainage/restoration, zero descriptors/handles/pending operations, root identity and exact prior receipt remain mandatory before removal; unknown or unquiesced state is preserved. The extra output diagnostic stores bounded data and never grants authority.

A later GREEN attempt needs a separate concrete source and launch review after the RED receipt is preserved. The planned integration will use a tiny child-owned public catalog fixture and the proven mutation witness, run the actual harness parity and rotating cases, unwrap harness.runCase(...).row for the worker, and keep the clock, observer and native hash ports explicitly synthetic. It must dispose the harness and remove only its known fixture before successful child continuation. None of that implementation is authorized to execute by this baseline contract.

No full fixture builder, native addon, host resource reading, benchmark clock, real extension body, GUI, account, Keychain, product build, installation or user-profile actions are in scope. All seven assessment controls remain false and tiny results stay unevaluated. The comparison task, parent driver, 735.324 ms issue and full 37-group/131-clause goal with exact three exclusions and approved extras remain open. Prior success/refusal reviews and completed producer scripts must not be replayed.
