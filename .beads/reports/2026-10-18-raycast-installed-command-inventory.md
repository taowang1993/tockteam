# Authenticated Installed Command Inventory

## Scope and Result

Source commit **`86dd57ad`** completes only `tockteam-qwzg.8.13.5`. `UserRaycastInstall.inventory()` returns frozen Host-only metadata for the approved current bundle, its exact owner-or-author namespace, enablement and all declared commands. Disabled approved commands remain discoverable; staged, changed or unapproved bytes do not become installed inventory.

Built view/no-view/menu commands reuse the existing bounded launch metadata. Missing JavaScript, unsupported modes/icons/declarations and unavailable private metadata have distinct inert reasons. This is **not a tested-compatibility badge**, execution approval, renderer capability or inter-extension permission. No code is imported, state directory created, legacy data relocated, primary selection changed or extension enabled by reading it.

The existing full-bundle admission is reused once. The private candidate helper accepts that already-verified digest for enumeration rather than hashing the same up-to-16-MiB bundle for every command. This does not change ordinary admission or launch checks. A 128-command/14-MiB fixture exercised the full manifest bound, including 126 built commands and two unbuilt entries; its roughly 200 ms is whole-test elapsed time, **not an API latency guarantee or before/after benchmark**.

## Confirmed Interim Findings

**Total: 2 P2 implementation/refactor findings, fixed before this source checkpoint.** They were not shipped production defects; the missing inventory feature and ordinary incomplete-feature RED are not counted as extra bugs.

1. **P2 — Refactoring delayed an existing declared-input error until after a private-state read.** Impact: an invalid argument declaration plus an unrelated state collision incorrectly reported `Command metadata storage changed` instead of the existing specific input error. Affected: `src/user-raycast-install.ts`, shared launch-metadata extraction. The public legacy `launchInfo()` regression failed RED, then passed after deferring the subtitle read until after input/title validation. Existing error wording and precedence remain unchanged.
2. **P2 — Broken saved metadata was labeled unsupported extension metadata.** Impact: linked/unreadable files or invalid saved subtitles incorrectly blamed extension declarations, hiding a recoverable private-data condition. Affected: new inventory classification in `src/user-raycast-install.ts`. Two public tests failed RED; `metadata-unavailable` now distinguishes those cases from `unsupported-metadata`. Foreign data is neither followed nor rewritten; healthy commands remain visible when only one saved subtitle is invalid.

## Verification

**15 new tests; 110 related tests passed, 0 failed/skipped.** `pnpm run typecheck` exits 0. Counts overlap, not additive. Exact final selection:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-installed-inventory.test.ts tests/user-raycast-install.test.ts tests/user-raycast-command-target.test.ts tests/user-raycast-command-target-runtime.test.ts tests/user-raycast-argument-install.test.ts tests/user-raycast-command-metadata-install.test.ts tests/user-raycast-command-metadata-runtime.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-environment.test.ts tests/user-raycast-registry.test.ts tests/user-raycast-command-launch-api.test.ts tests/user-raycast-action-aliases.test.ts
pnpm run typecheck
```

Coverage includes approval/enablement separation, immutable nested choices, exact owner precedence/no invented author fallback, changed sibling/namespace/selection/helper/trust refusal, live-source/staged-candidate isolation, cold reopen/update/recovery, per-command subtitles, and unchanged bytes/inodes/modes/mtime for existing private state/support/cache receipts. The original installer, Manager, command owner and selected Main/launcher baselines were retained; all four out-of-scope source pins match. First-party execution markers were never created by inventory reads.

Parent review applied simplification, security/hardening and performance references. No independent review is claimed. No GUI or visible UI changed; no replacement screenshot is necessary. Related runtime tests exercise first-party commands and their normal cleanup, not a fresh native GUI birth journal or installed evidence.

Private original source, pins and ten RED/GREEN/typecheck logs:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-command-inventory.noindex-Oaal45
```

## Remaining Work

This Host API is a prerequisite, not multiple-install support by itself. Persistent independent installation custody, Desktop selection, exact cross-extension resolution and explicit permission, generic menus/refresh, remaining SDK families, historical wait recaptures `.7.1`, coordinated root/build/stage `.7.3`, native/account approvals, full Desktop/installed and human acceptance remain open. No user installation, provider/account access, native effect, push or app restart occurred. Goal mode remains inactive.
