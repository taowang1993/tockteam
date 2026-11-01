# Saved-Menu Setup File Hooks

The setup-only binding manager now installs and restores the selected Node filesystem functions across default objects and live ESM imports. The final focused run passed **8/8**, with zero failures, skips, cancellations, or todos. This is a finite preparation checkpoint for the saved-menu comparison worker. The 735.324 ms restoration issue and the full 37-group / 131-clause objective remain open.

## Result and Scope

The manager covers a fixed list of 11 synchronous and five promise API bindings. It validates both records before mutation, preserves property flags, synchronizes builtin ESM exports, and checks every selected binding before restoring any of them. It rejects overlapping installation and leaves a newer owner intact when an old restored handle is reused.

Real filesystem calls exercised mkdirSync and mkdir: three synchronous calls and four promise calls, including an EEXIST rejection. Pre-imported named bindings, namespaces, defaults, and later imports all followed the exact supplied functions. The original returned promises and rejection object reached the caller. All 16 binding identities and descriptors were checked by the boundary test, but the remaining APIs were not invoked as filesystem operations.

Replacement bodies remain trusted first-party code. Function-shape checks do not prove that an arbitrary ordinary function behaves synchronously or preserves return values. The manager has no path checks and grants no file ownership, confinement, or cleanup authority.

## Actual Verification

The final command used the staged Node 24.20.0, arm64, ABI 137, V8 13.6.233.17-node.53:

~~~sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-fs-hooks-cycle-02-green.noindex/saved-menu-fixture-fs-hooks-boundaries.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-fs-hooks-cycle-02-green.noindex/saved-menu-fixture-fs-hooks.test.mjs
~~~

The four saved runs are separate histories:

- Cycle 01 RED, a4b7fd: 0 passed / 1 failed. The stub retained the original mkdirSync binding. Its complete known small fixture was removed after the intended assertion failed.
- Cycle 01 GREEN, 47afd7: 1/1 passed using the same frozen main test.
- Cycle 02 boundary RED, bf359f: 5 passed / 2 failed out of 7. The invalid-input subtest and its enclosing parent failed because a bound async callback was accepted. The unexpectedly accepted hook batch was restored; later ownership checks still passed.
- Cycle 02 combined GREEN, 1924f3: 8/8 passed using the same boundary test plus the main test.

The historical total is 17 test results, 14 passed and three failed; this is not one acceptance gate. The final gate is 8/8. All calls were terminal. External checksum preflights passed 6, 6, 6, and 7 pinned files respectively.

The inventory records 27 files / 133,143 bytes across four proof roots and two preserved unexecuted drafts. Root independently checked all full file identities, exact root entry sets, source hashes, and byte-for-byte equality with 12 original tool returns. The successful origin check is 633a79. All three tiny fixture roots are independently absent; each contained zero file bytes and only the two known empty directories.

## Confirmed Findings

Current helper findings: **0**. Product findings: **0**. One historical private-helper finding was fixed.

1. **[P2] Bound async/generator functions bypassed the initial function-shape checks.** Node's type predicates returned false for these bound functions. A read-only probe, 35bfb5, confirmed their distinct prototypes. The manager now checks current-realm function prototypes without invoking callbacks. The same boundary test passed in the final 8/8 run. Affected file: saved-menu-fixture-fs-hooks.mjs.

Both Root and independent review applied the Code Simplification, Security and Hardening, and Performance Optimization references. The independent review has zero current findings. The original drafts remain preserved. Before their first execution, the main test gained a creator-identity and known-empty-child fence; the boundary test gained original-function forwarding and cleanup for unexpected acceptance, stronger foreign-descriptor checks, and exception-safe nested cleanup.

Preparation also retained two tool-only corrections: a draft-copy call used a noncanonical relative path and was refused before writes; the first read-only evidence checker compared a Buffer directly with text. Corrected calls used canonical paths and byte equality. Neither is a product failure or a behavioral RED.

## Limits and Next Work

No whole fixture builder, public setup recipe, native addon, large fixture, host-resource sampler, benchmark clock, GUI, build, package, or installed app was exercised by this checkpoint. Unexpected platform descriptor-transition/rollback failures remain untested. The source and compatibility ledger are unchanged.

A separate read-only directory FileHandle probe, 66245e, inspected the next hook points and closed its handle with fd -1. On this Node build, writeFile and sync are prototype methods, while close is an own property on each handle. No FileHandle hook was installed and no FileHandle write occurred.

The source write map in reviews/fixture-write-map.md remains the next implementation boundary. A complete witness must observe synchronous path/fd writes, promise writers, FileHandle operations, staging rotations and deletions; track pending operations and handles; preserve unknown or unsealed data; and restore every hook before parity or timing. That implementation and its small real public-API checks are still required before a separate large-fixture launch review.

Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f. The compatibility ledger remains 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 (277 entries / 1,057 pins); completion flags remain false.
