# Clipboard Bridge Process Ownership

The Clipboard builder now passes its existing PID first and the actual owned ChildProcess second to its optional observer. This is the sole builder change. The test file replaces raw spawn/spawnSync and saved numeric liveness probes with owned child handles and public group-retirement proof.

Fresh checks:

- On the unchanged old builder, the migrated observer-failure selector exited 1 only because COMPILER_CHILD_RECORDED remained false. It had already observed the original fixture observer rejection and empty private compiler output through the existing owned-cleanup path. The RED root /tmp/tockteam-clipboard-observer.noindex-WnXXfu remains preserved. No saved PID query ran.
- The identical test passed after the one-line observer extension.
- The exact complete file passed 11/11 with no failures, skips or cancellations; stderr was empty.
- TypeScript --noEmit --pretty false exited 0 with empty diagnostics.
- All 23 selected source identities/hashes were unchanged across each job. All four outer jobs completed public group retirement. Sessions 54218/22916 and workers 52278/52279 are terminal and must not be queried again.

The full private bridge case required its seven actual handles (compiler, four image workers, CPU probe and GC probe) to be present and publicly retired before root removal. The observer child and its compiler were checked separately. Both successful private roots were identity-checked and removed; failed or incomplete proof preserves them.

The seven pure test names and callback bodies and both CPU/GC probe scripts were AST-compared with the original and remain exact. Existing checks retained universal Mach-O headers, Clipboard ABI 3/Paste ABI 1, plain-Node refusal before actual system writes/target operations, receipt capacity/ownership/immutability, private extensionless PDF/GIF processing and missing/invalid file fallback. The private CPU probe terminated with SIGXCPU. The private --expose-gc process recovered abandoned receipt capacity within its original bounded loop. This is functional child-process evidence, not host GC, throughput improvement, x86 runtime or actual Clipboard/UI acceptance. The elapsed missing/invalid-file diagnostics do not resolve the separate restore pause.

Root read the actual test, builder, worker and 17 mapped first-party sources/includes plus the file predicate before execution; four staged Node headers matched accepted earlier input identities/hashes. Native implementation sources, app bundles and user profiles were not changed. The runs did not enter the system Clipboard/Pasteboard, app activation, input, accounts or providers.

Root corrected two draft test issues before the first execution: workerChildren must be declared in the scope used by finally, and both root removals require the original inode/owner/mode. Nested subtest completion is explicitly tracked. Root and independent reviews applied code simplification, security/hardening and performance references; 0 material findings remain.

Original RED stdout whitespace-only diagnostic lines 17 and 24 are preserved exactly as the sole whitespace-check exception.

Finite task tockteam-qwzg.10.5.12.2.1.5.10. The bounded 19-file inventory now has 16 migrated files, 2 inert fake-process fixtures and 1 remaining durable-cache candidate. It is not a repository-wide audit. The 37-group / 131-clause goal with exactly three exclusions plus approved extras remains incomplete; final native/installed/provider/human/source/licensing gates and the 735.324 ms restore pause stay open. No native64 or manual-interaction replay occurred.
