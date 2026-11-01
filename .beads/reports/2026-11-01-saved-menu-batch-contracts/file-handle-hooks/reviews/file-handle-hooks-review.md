# Saved-Menu FileHandle Hook Review

## Scope and Current Status

Reviewed the per-handle hook manager, its main test, the corrected boundary test, and their saved RED/GREEN records. The manager shadows selected methods on one caller-supplied handle. It does not establish Node brand, file/path ownership, pending-I/O drainage, or cleanup authority. I applied the Code Simplification, Security and Hardening, and Performance Optimization references. No code was imported or executed for this review.

**Current confirmed source findings: 0; product findings: 0. Historical fixed test-draft findings: 2.** Both test-draft issues below were caught before the final execution and corrected in the final boundary file. They are test defects, not implementation defects.

1. **[P2] The own-value fault case asserted the foreign value was still the wrapper.** Impact: the test would fail when the manager correctly refused to restore over an injected foreign method value. Affected path: the preserved unexecuted boundary draft, `work/saved-menu-fixture-file-handle-hooks-boundaries-draft-01.test.mjs`. Fixed before execution: the final test asserts that the selected field retains the injected foreign descriptor while the other selected shadows remain installed. Verification: final boundary test hash `1591014a730b2b7002fe1e995853fbb3953b1895f3751a127e9064c58367f127` is pinned in the frozen manifest and passes in the final combined run.
2. **[P2] The handle-prototype fault case built a descriptor from an undefined field before entering its inner fault guard.** Impact: setup could fail before the intended ownership/refusal checks ran. The outer `withClosedHandles` cleanup still catches that setup error, restores any registered manager, and closes the handle. Affected path: the same preserved unexecuted boundary draft. Fixed before execution: the final test treats the handle-prototype case separately and enters the guarded mutation path without constructing a method descriptor. Verification: the same final combined run passes 7/7, with no failures, skips, or cancellations.

## Implementation Review

- `dataRecord` rejects non-plain records, proxies, accessors, symbol/unknown keys, and missing or extra fields without reading user-defined getters (`saved-menu-fixture-file-handle-hooks.mjs:8–21`). The manager requires the three named overrides and a non-proxy, extensible target.
- Before mutation, it checks the pinned handle shape: `writeFile` and `sync` are mutable data methods inherited from the immediate prototype, while `close` is a mutable own method (`:32–54`). It records the target's prototype and all three selected descriptors. It adds own shadows for the inherited methods, replaces the existing own `close`, and leaves the prototype unchanged.
- `assertCurrent` validates prototype identity, inherited method descriptors, and each own handle descriptor before any transition (`:57–68`). Install and restore apply only after the full selected set passes that check. On a failed transition it rolls back only while fields still match the original or installed descriptors, preserving both errors if rollback fails (`:70–93`). It does not modify global `fs` bindings.
- A `WeakMap` tracks ownership per exact handle. Same-handle nesting is refused, distinct handles can have independent managers, and a restored stale handle cannot write over a newer lease (`:6`, `:95–117`). `verify()` checks current descriptors; `snapshot()` only describes that manager's lifecycle.
- Replacements are trusted caller-supplied functions. The manager rejects proxies and generator functions and accepts ordinary or async function shapes, but does not invoke or inspect callback results. It does not prove an ordinary function returns a promise or preserve arbitrary callback semantics.

## Saved Verification

The initial FileHandle RED (`work/saved-menu-comparison-file-handle-hooks-cycle-01-red.noindex/exec-result.json`, SHA-256 `990d771e70b7cc45c0e26fffb3a293c2d784405eb0291fc27d0fd6aeed2f4e1c`) failed because the stub had not installed the `writeFile` shadow; the 38-byte creator-owned fixture was removed by its exact receipt. The same main test passed in GREEN (`...cycle-01-green.noindex/exec-result.json`, SHA-256 `c6bb3d1d5d1c7aa72e44ae415ad3671ffe66be596e21f711eb9e9d439b2e62c6`).

The final boundary run is saved in `work/saved-menu-comparison-file-handle-hooks-boundaries-01.noindex`. Its frozen manifest pins the helper, unchanged main test, and corrected boundary test. The actual combined run passes 7/7 with no skips or cancellations. It uses real but already-closed read-only directory handles for descriptor, ownership, malformed-input, foreign-mutation, nested/disjoint lease, reinstallation, and stale-handle checks. The unchanged main test separately exercises a real small file handle: write, sync, close, post-close `EBADF`, promise identity, receiver preservation, descriptors, and exact receipt cleanup for a 38-byte fixture. The tests do not establish pending-operation drainage or ownership of arbitrary handles.

## Limits and Next Gate

This is a method-binding helper for a caller that already has the intended handle. It is not a general FileHandle interceptor or sandbox. It does not alter `FileHandle` prototypes or global filesystem APIs, and it supplies no path/FD ownership, close-lifetime, actor, or cleanup proof. Forwarding the selected inherited `writeFile` and `sync` methods was tested. Other inherited methods, admission based on a Node FileHandle brand, unpinned Node versions, method-promise behavior under concurrent calls, and full-builder integration remain outside this check. Unexpected platform failures during descriptor transition or rollback were not fault-injected.

No product setup, full builder, full filesystem mutation witness, native addon, large fixture, host-resource sampling, or performance comparison was reviewed or run. FileHandle ownership and complete setup cleanup remain unverified. No tests were run by the reviewer.

## Reviewed Pins

- Hook manager: `b41082dbea8cce1aeeabeb42272e15076e9818450c8fb4523bbf2ab877943909`
- Main FileHandle test: `a66b85ecbd41672a30be0c0ff57c08c93150eba8d6d0fe5b256db1d1faff0764`
- Final boundary test: `1591014a730b2b7002fe1e995853fbb3953b1895f3751a127e9064c58367f127`
- Preserved unexecuted boundary draft: `b4050c066cfd27c2286917133f2f92a367793aadf55b7723584a1aec5e7bd87b`
- Final boundary manifest: `11e533ee566cfe456812683c69b4e4a36710832cde49e6d98806ec9fa93a544c`
- Final combined execution receipt: `ccb875a0b505870882d857c8220b98c69a52b2f5b20d4b99f31269b6ce667eb2`
