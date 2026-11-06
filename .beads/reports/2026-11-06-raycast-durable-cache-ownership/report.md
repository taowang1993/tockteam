# Durable Cache Process Ownership

The final bounded process candidate now uses existing ownership contracts throughout its ten affected cache cases. No manager, cache, storage or native implementation changed. The shared test fixture adds an opt-in manual cleanup mode and an identity-checked cleanupRoot method; its default automatic callback is unchanged.

Fresh verification:

- Ten exact private cases passed 10/10, with no skips/cancellations and empty stderr: a real manager/cold-reopen case, five interrupted-write phases, concurrent commands, a synchronous classified-hit race and two real hot-journal cases.
- TypeScript --noEmit --pretty false exited 0 with empty diagnostics. It ran after the cache suite to avoid extra CPU contention during the journal timing checks.
- Both outer jobs completed public group retirement; all 16 selected input identities/hashes stayed unchanged. Sessions 24275/76492 are terminal and must not be queried again.
- Actual helper lifecycle checks passed for unchanged automatic cleanup, caller-controlled manual cleanup and refusal of a replacement directory. The replacement and original directories were both created by this verification and only explicitly cleaned after the refusal/identity checks.
- AST comparison preserved all 39 test-name expressions, all arguments/bodies of 34 unaffected declarations, and all five generated worker/command scripts. Five edited declarations expand into the ten selected cases.

Manager close is checked through the existing awaited close()/childPid-undefined contract; its implementation clears cleanup custody only after owned-stop success. No signal-capable manager API was added. Five writers retain their deliberate current-self SIGSTOP crash hook and are retired through the existing owned helper. Concurrent cleanup attempts both actual handles. The synchronous spawnSync case checks its actual error/status/signal completion fields and makes no group-retirement claim from a saved PID.

The hot-journal interruption must remain synchronous inside DatabaseSync.exec/cache.get. Its fully reviewed leaf worker spawns no children. The parent checks the exact retained ChildProcess is live and uses its synchronous SIGSTOP/SIGKILL methods, then awaits owned group cleanup/public proof after the cache call unwinds. Actual SIGKILL, real one-COMMIT hot headers, journal identity/limits, data/payload/allocation preservation and no-recreation assertions all passed. No header was manufactured and no journal attempt was retried.

Manual process-sensitive roots are removed only after body proof and confirmed cleanup. Manager/private fixture roots have original device/inode/owner/mode checks. The only remaining process.kill call is the generated writer stopping itself; two live-handle kill calls implement the synchronous leaf crash hook. There are no saved PID/group liveness probes. These intentional current operations are classified separately in current-operations-01.

The contention case reported a 328.209375 ms whole call against a configured 250 ms SQLite busy wait; that is not a 250 ms API deadline or a restore-pause improvement. Root and independent review applied code simplification, security/hardening and performance references; 0 material findings remain. The first helper-lifecycle harness had an identifier collision at parse time before any effect; the corrected harness then passed all three cases.

Finite task tockteam-qwzg.10.5.12.2.1.5.11 completes the bounded 19-file inventory: 17 migrated files and 2 inert fake-process fixtures, 0 remaining in that inventory. This is not a repository-wide audit or complete process-helper rewrite. The full 37-group / 131-clause goal with exactly three exclusions plus approved extras remains incomplete. Native/installed/provider/human/final source/licensing gates and the 735.324 ms restore pause remain open. No broad cache suite, native64, application/UI/Clipboard, account/provider or manual-interaction replay occurred.
