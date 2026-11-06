# Clipboard Worker Ownership

The optional Clipboard image-preparation observer now receives its existing PID first and the actual owned ChildProcess second. Three fixture files retain that handle and assert public group retirement instead of probing saved PIDs or process-group numbers after retirement. No default, bounds, worker command, custody, staleness or quit behavior changed.

The unchanged source at 368eb7b0 exposed no second argument. The migrated first test failed with exit 1 at assert.ok(child), after exact synthetic image bytes had returned through the existing cleanup path. The same test passed after the two-line type/callback extension. The RED private root /tmp/tockteam-clipboard-preparer-qFRs3b remains preserved; it was not reused or deleted.

Fresh checks:

- The exact original selector: RED 1, then GREEN 0 with identical test bytes.
- The three changed test files: 19 passed, 0 failed, 0 skipped, 0 cancelled.
- TypeScript --noEmit --pretty false: exit 0, empty diagnostics.
- Every outer job retained its ChildProcess and completed existing owned cleanup with public group-retired proof. No active test job remains.

The suite retains exact wire/frame parity, HOME preservation and secret filtering, malformed input and frame rejection, output limits, capacity, timeout, staleness, observer failure, startup failure, failed-stop custody, delayed discard, retry and secure-quit assertions. All workers are first-party synthetic Node fixtures. No real Clipboard, selection, native compiler, app, GUI, account or provider operation ran.

Root corrected a draft teardown issue before the first execution: merely logging uncertain cleanup would weaken the old assertions. Teardown now asserts retirement, removes a root only after close succeeds and all expected handles have public proof, and restores the dummy environment variable unconditionally. The descendant fixture proves the tracked worker and captured group members; it does not establish arbitrary unknown-process adoption or separately probe a historical descendant PID.

Root and independent review applied code simplification, security and hardening, and performance optimization; 0 material findings remain. The observer is a trusted first-party option, with no new dependency or external boundary. Existing one-argument callers remain valid.

The raw RED stdout contains original whitespace-only assertion diagnostic lines 17 and 19. They are preserved exactly and are the sole whitespace-check exception.

Scope: finite task tockteam-qwzg.10.5.12.2.1.5.7 only. The bounded 19-file classification now has 9 migrated files, 2 inert fake-process fixtures and 8 remaining candidate files. This is not a repository-wide audit. The full 37-group / 131-clause goal, exactly three exclusions plus approved extras, remains incomplete. Native presentation, installed/provider/human checks, final source/licensing acceptance and the 735.324 ms restore pause remain open. No native64 or manual-interaction replay occurred.
