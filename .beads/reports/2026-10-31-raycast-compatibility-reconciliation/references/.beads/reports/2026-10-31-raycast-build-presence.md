# Recorded Build Actor Presence

The Host recovery module now provides `createUserRaycastBuildPresenceProbe`, a separate synchronous adapter for the existing pure classifier. It captures its callback once, validates exactly two own data fields (`pid`, `group`), then passes only a validated positive process number or negative group number with literal signal `0`. It never stops or adopts a process. A true result means present; only an own data error code `ESRCH` means absent. Refusal, malformed/error/getter/inherited values and other outcomes remain unknown. Constructing it performs no query. The classifier still requires its injected callback and has no new default behavior.

The public RED selected five tests against the existing module and failed because this factory did not exist. The final Parent selection passed **24/24 across four exact files**; independent presence/classifier checks passed **18/18**. Parent no-emit TypeScript and whitespace checks passed. Both reviews applied code simplification, security/hardening and performance references. **Confirmed findings: 0; remaining findings: 0.**

```sh
.stage/node-runtime/bin/node --test --test-timeout=10000 --test-reporter=tap tests/user-raycast-build-presence.test.ts tests/user-raycast-build-recovery.test.ts tests/user-raycast-build-inventory.test.ts tests/user-raycast-build-inventory-boundaries.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Checks cover sign conversion, zero-only calls, safe-integer bounds, no calls on malformed/getter/inherited targets, uncertain/permission outcomes, error-code accessors and conservative composition. A default-wiring test temporarily replaces `process.kill` with a local stub, constructs the factory without a query, restores the real method, then confirms that only the captured stub receives the later query. No saved/fake PID reached the OS and no actual OS presence behavior was tested. These checks grant no deletion authority or sandbox claim.

This is the finite `.10.5.8.1` presence adapter. Removal parent `.10.5.8` remains incomplete: a durable cleanup claim/actor protocol and safe destructive traversal have not been implemented or chosen. Main/IPC/UI do not use the adapter or storage reader yet. There was no user-root scan/removal, app/native/addon/GUI/account/clipboard/Keychain or installed-app action. The full 37-group / 131-clause scope plus approved extras, saved-menu pause and final acceptance gates remain open. Source pins and unchanged RED/GREEN/review/typecheck receipts are in the adjacent `2026-10-31-raycast-build-presence` directory.
