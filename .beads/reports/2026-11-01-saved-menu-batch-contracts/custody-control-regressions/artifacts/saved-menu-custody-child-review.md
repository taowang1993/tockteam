# Saved-Menu Custody Child: Static Review

## Result

**Current confirmed findings: 0.** The module is suitable for the limited pure release-envelope and boundary checks. This is not approval to launch the guarded child: the parent supervisor/preparer does not exist in this review scope, and the child CLI was not run.

All three review references were applied: code simplification, security and hardening, and performance optimization.

## Reviewed Inputs and Saved Evidence

- Guarded child source: `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-child.mjs`, SHA-256 `86d59d9c2c813d95cd4019561be9f02bb1334fe59bf89b0192e4c2873f98097f` (7,964 bytes).
- Pure primary test: `work/saved-menu-custody-protocol-coverage-01.noindex/saved-menu-snapshot-custody-protocol.test.mjs`, SHA-256 `d40fa2718b33ca09b662a2c4cf2214eb68eccd5bf5837263c258d7844f388d78`.
- Pure boundary tests: `work/saved-menu-custody-protocol-coverage-01.noindex/saved-menu-snapshot-custody-protocol-boundaries.test.mjs`, SHA-256 `861768b92cf18e2c6ca5b30a0b751007e7b722ac32945834f61584aaf1cf03d0`.
- Coverage receipt: `work/saved-menu-custody-protocol-coverage-01.noindex/exec-result.json`, chunk `960cc0`, exit 0, 8/8 passed, 0 failed/skipped/cancelled. The receipt says the guarded CLI was imported but not invoked; actual child launch, OS process queries/signals, resources, native add-on, and large fixture are all false.

## Review

The pure validator requires exact own-data shapes for the IPC message and expected identity, rejects proxies/accessors without invoking their traps/getters, bounds and validates scalar fields, and returns a frozen copy. The eight pure tests cover all release phases, exact field and identity mismatches, PID scalar bounds, canonical uint64 root identities, malformed records, and coercion hooks. The saved history includes a genuine pure-validator RED (`196fae`, exit 1: a release naming a different child was accepted) and its GREEN (`55900e`, exit 0, 1/1). That RED exercises only the pure validator; fake PID values were not queried or signaled.

The direct CLI path is guarded. Importing the module for the pure tests does not enter `main`; its top-level imports are Node built-ins, while filesystem reads, process metadata checks, IPC listeners, stdout/stderr reporting, and the 10-second disconnect fallback are inside the CLI path. The child never forks, writes a fixture, imports product/add-on code, or contacts a network or GUI surface.

On direct invocation, the child pins the Node executable/version/ABI/V8/architecture/platform and rejects unexpected argv/preload/cache settings. It validates the fixed private root and phase-specific temporary directory, checks their canonical paths and owner/mode/identity, reads `owner.json` through a bounded no-follow descriptor with before/after identity checks and ordered read/close error retention, and authenticates the owner digest before accepting release. The release must exactly match the child’s current PID, parent PID, phase, owner digest, and root device/inode/UID; the child rechecks its root, temporary directory, and owner file before sending `ready`.

The implementation is small and keeps the child as a handshake endpoint rather than adding cleanup authority. There is no throughput claim or heavy work to optimize. The checks are appropriate for a trusted private child, not a same-UID adversarial sandbox.

## Integration Conditions and Unverified Gates

The future parent must capture the actual newly spawned `ChildProcess` handle and its live PID/birth/session/group identity, preserve the intended environment/HOME/private temporary root, and only send release after independently validating current identity and owner/root pins. It must wait for actual close, use bounded cleanup and identity-bound temporary-root removal, and continue SecurityAgent monitoring through teardown. None of those parent-side guarantees is established here.

The CLI body, its filesystem checks against a real fresh root, its IPC handshake, the timeout/disconnect behavior, actual child close, actor custody, and cleanup have not been executed or tested. No source/API/test/child execution was performed for this review. The pure 8/8 result is not child custody proof or launch GO.
