# Saved-Menu FileHandle Method Hooks

The per-handle binding manager now installs and restores writeFile, sync, and close on the caller's actual handle. The final focused run passed **7/7**, with zero failures, skips, cancellations, or todos. This is another finite preparation checkpoint for the saved-menu comparison worker. The 735.324 ms restoration issue and the full 37-group / 131-clause objective remain open.

## Result and Boundary

On the pinned Node build, writeFile and sync are inherited prototype methods; close is an own field on each handle. The manager adds two own method shadows and replaces the existing own close field. Restoration removes those two shadows, restores the original close descriptor, and leaves the prototype unchanged.

Every transition first checks all selected own descriptors, the handle's prototype identity, and the inherited descriptors. Foreign own values, property flags, prototype methods, or prototype identity make restoration refuse the whole batch. A WeakMap lease prevents nesting on one handle while allowing independent handles; an old restored manager leaves a newer owner intact.

The caller supplies the intended handle and trusted replacement bodies. Descriptor checks do not establish a Node FileHandle brand, path ownership, FD ownership, pending-I/O drainage, or arbitrary callback behavior. The manager does not open or close resources itself.

## Actual Verification

The final command used staged Node 24.20.0, arm64, ABI 137, V8 13.6.233.17-node.53:

~~~sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-file-handle-hooks-boundaries-01.noindex/saved-menu-fixture-file-handle-hooks-boundaries.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-file-handle-hooks-boundaries-01.noindex/saved-menu-fixture-file-handle-hooks.test.mjs
~~~

The unchanged main test uses one real file: write a known 38-byte buffer, sync, close, then observe EBADF from a post-close write. It checks all four original returned promises, native receiver preservation, rejection-object identity, own-property absence after restoration, the original close descriptor, and unchanged prototype and filesystem bindings. The handle is closed and the complete known file receipt is sealed before the first binding assertion.

The saved runs are separate histories:

- RED 8a48ee: 0 passed / 1 failed. The stub retained the inherited original writeFile function. The real handle closed and the 38-byte fixture was removed using its receipt.
- GREEN c81313: 1/1 passed using the same main test.
- Final combined characterization 394d96: 7/7 passed using the unchanged implementation and main test plus the corrected boundary test. This count includes five boundary subtests, their enclosing parent, and the main test.

The historical total is nine test results, eight passed and one failed; it is not one acceptance gate. External checksum preflights passed six, six, and seven pinned files. All tool calls were terminal.

Boundary tests use actual read-only directory handles that are closed before binding checks and closed again safely in finally. They cover malformed records, proxy/accessor trap silence, accepted function shapes without callback invocation, nested and disjoint owners, foreign own/prototype mutations, and stale-manager restoration. Deliberate test-owned prototype faults occur only inside the private Node test process and are repaired only while the injected identity or full descriptor still matches.

The inventory contains 20 files / 101,492 bytes: 19 leaves across three proof roots and one preserved unexecuted draft. Root's independent read-only check e29255 verified every full file identity, exact root set, source pin, original freeze-manifest hash, and byte equality with nine original tool returns. All three 38-byte fixture roots are independently absent.

## Confirmed Findings

Current implementation findings: **0**. Product findings: **0**. Two historical test-draft findings were fixed before its first execution.

1. **[P2] The own-value fault case expected the injected field to remain the wrapper.** This would reject correct preservation of the foreign value. The corrected test checks that field's full injected descriptor and the other unchanged installed fields. Affected file: the preserved boundary draft. Verification: the corrected boundary is pinned by the final manifest and passes in 394d96.
2. **[P2] The prototype-identity case dereferenced an undefined descriptor before its inner fault guard.** This would stop setup before exercising the intended refusal. The outer handle fixture guard still restores registered managers and closes handles. The corrected test avoids building a method descriptor for that case; the same final run passes.

Both Root and independent review applied the Code Simplification, Security and Hardening, and Performance Optimization references. The independent review has zero current findings. The original draft remains preserved; no product finding or implementation regression was manufactured from its unexecuted defects.

## Limits and Next Work

The main test proves these selected methods on its own small file. Binding-only cases use already-closed directory handles. Unexpected platform descriptor-transition or rollback failures, concurrent method calls, other inherited methods, and arbitrary handle admission remain unverified.

The earlier 16-binding filesystem manager checkpoint f486728f has its own 8/8 evidence. These two finite checks do not establish their integration, an open-promise observer, a complete mutation witness, or full public setup behavior. No whole builder, large fixture, native addon, host-resource sampler, benchmark clock, GUI, build, package, or installed app was exercised here.

Next, connect the binding helpers to the bounded ownership observer and prove actual synchronous and promise setup writes, FileHandle activity, rename/rotation/delete handling, pending-operation drainage, and complete removal of hooks before parity or timing. The source write map is preserved in reviews/fixture-write-map.md. A separate concrete implementation and launch review remains necessary for the large profile.

Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f. The compatibility ledger remains 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 (277 entries / 1,057 pins); completion flags remain false.
