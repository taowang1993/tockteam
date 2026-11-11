# Source Fixture Cleanup Before the Final Run

The four source-test fixtures now keep cleanup tied to their original children. The final focused run passed **36 of 36 checks**, with zero skips, failures or cancellations, and TypeScript noEmit passed. No app or product build ran. The full current root selection remains a separate pending gate.

Confirmed verification-tool findings: **1**, fixed. Confirmed new product findings: **0**.

1. **P2 — Real fixture cleanup used saved numeric process groups.** Four test files could invoke the legacy group cleanup after a child exited. Detached Mac/Linux fixtures now register and watch the original child, await its retained cleanup on normal and failure paths, and check retirement before removing fixtures. The legacy cleanup algorithm test keeps real child closure and escalation but virtualizes its Unix group/probe boundary, mapping signals only to its original child. The production helper and Windows branches are unchanged. Affected files: `process-cleanup.test.ts`, `tocktutor-installed-proof.test.ts`, `launcher-package-dependencies.test.ts`, and `user-raycast-command-owner-fixture-cleanup.test.ts`. Focused checks and independent review passed.

The initial typecheck found six annotations needed in two migrated test files. Type-only corrections preserved runtime expressions; the final 36-check run and noEmit both passed. Those setup errors are retained below and are not product findings. No artificial behavioral RED was added for this test-only cleanup migration.

Existing child code, data, timeouts and assertions were retained. The pure Windows query/probe cases remain covered; no native Windows result is claimed. The focused temporary root was verified empty and removed. The source run’s original tool handles were 71998 and 60988 (both exit 0); typecheck handles were 97832 (exit 2) and 10437 (exit 0), all terminal. Broader source/build/installed/native/provider/human acceptance and the full 37-group goal remain open.
