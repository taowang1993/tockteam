# Independent Installed-Extension Custody

## Finite Scope and Result

Source **`e7131032`**, with the cold-state coverage checkpoint **`3ee16b32`**, completes only `tockteam-qwzg.8.13.7`. `UserRaycastInstallCatalog` composes the existing installer; it is not another runtime, plugin loader or execution authority.

The existing unsuffixed `user-raycast-install` root stays in place. Its current/previous versions, decisions, private state, support and cache locations are not moved. New exact extension/owner-or-author namespaces receive independent hash-keyed folders. Identical extension slugs from different creators stay separate. Historical legacy recovery that duplicates a namespace makes exact resolution ambiguous rather than silently choosing a winner.

Preparation keeps the selected installation available. Digest-bound approval selects the approved installation and leaves it disabled; explicit selection never enables or executes it. Each installation retains its own update, recovery, removal, private state and command metadata. Reviewed-stage transfer authenticates copied bytes and never rereads their live source. Installed identity does not depend on mutable private command state being readable.

**Production selection and inter-extension launching are not connected yet.** Main, renderer, preload and the command owner were not changed in this slice. Main still has no catalog resolver or real consent provider; foreign SDK requests remain denied. This is a verified persistence prerequisite, not an end-user compatibility claim or completion of parent `.8.13`.

## Persistence and Ownership Boundaries

- Host-only opaque IDs are `legacy` or the SHA-256 of the exact extension/creator pair; SDK namespace text is not a filesystem selector. Unknown creators do not acquire an ignored author fallback.
- Catalog/member receipts bind the version, token and native directory identity. Existing foreign, linked, replaced, oversized or malformed records are rejected without adoption, chmod or cleanup. Unknown loose files are preserved.
- Physical separation is checked read-only against admitted canonical existing ancestry, retaining absent suffixes, including macOS's supported `/tmp` and `/var` aliases. It is rechecked before catalog creation/mutation.
- Discovery is bounded to 64 managed slots plus legacy and 96 root entries. Mutations reserve room for new permanent member/review/pointer entries before creating them or consuming an approval candidate. Explicit clean removal releases a slot; unrelated residual files remain intact.
- A durable exact pending target/digest is recorded before real approval. Cold retries after target approval or selected-pointer publication recognize the already-applied digest instead of rotating the genuine previous version again. A transferred legacy stage stays untouched and is suppressed after completed approval.
- Mutations serialize within one catalog instance. The future sole Desktop owner must also coordinate direct installer mutations and drain runtimes before removal. Path-based asynchronous atomic writes and surrounding identity checks are **not** a universal race-free filesystem sandbox or proof of every crash/fsync boundary.
- Catalog reads import no extension code, create no state and enable nothing. Approved commands remain trusted local programs, not OS sandboxes.

## Confirmed Interim Findings

**Total: 5 P2 findings, reproduced and fixed before acceptance; 0 unresolved.** Two were parent-found during implementation and three came from independent source review. Missing-feature RED checks, the initially absent `remove()` method and a test callback's missing parameter types are not extra product findings. These were unshipped implementation defects.

1. **P2 — Physical aliases bypassed root separation.** Impact: a catalog physically nested in legacy state could lose independent installs when legacy was removed. Affected: the new catalog constructor/creation boundary in `src/user-raycast-catalog.ts`. Both macOS alias tests failed with `Missing expected exception`; canonical read-only ancestry comparison now rejects both spellings/nesting directions before any fixture bytes, identity or mode changes. Independently re-reviewed as resolved.
2. **P2 — Legacy-origin approval lacked a durable retry target.** Impact: consuming a same-namespace stage lost the approval request; retransferring a different-namespace stage rotated twice and could replace the real previous version. Affected: pending-target normalization and approval in `src/user-raycast-catalog.ts`. All four real-target approval/publication-fault cases failed RED. The same staged/applied receipt now covers legacy and members; cold retry preserves current/previous identities, bytes, modes and timestamps, and the genuine previous digest remains recoverable. Independently re-reviewed as resolved.
3. **P2 — Valid bytes from another creator could enter a bound member.** Impact: a valid staged or already-approved candidate could violate that folder's exact namespace. Affected: pending resolution, explicit selection and namespace authentication in `src/user-raycast-catalog.ts`. Both cases failed RED with `Missing expected rejection`; current identity is checked against the owned member namespace before acceptance. Fixed and included in independent review.
4. **P2 — Accepted growth could overflow discovery's own entry bound.** Impact: intact installations became undiscoverable after this writer created entry 97. Affected: bounded enumeration, store admission, approval and record publication in `src/user-raycast-catalog.ts`. Five exact-bound cases failed RED; the positive 95-to-96 case already passed. Capacity now accounts for distinct absent owned records before growth; failed operations retain readable inventory, selection, candidates and loose files. Independently re-reviewed as resolved.
5. **P2 — An unmarked incomplete member hid intact installations.** Impact: an interrupted/unowned directory made roster enumeration fail with `ENOENT`, even while legacy remained authenticated. Affected: `entries()` in `src/user-raycast-catalog.ts`. The public regression failed RED; unprovable folders are omitted from discovery but still refused for explicit admission/retry, never adopted or overwritten. Fixed and included in independent review.

## Verification

Final current-checkout results, with overlapping counts:

- **44 catalog checks**, all passing in the related selection.
- **138 related checks passed**, 0 failed/skipped, 28.751 s.
- Completed full user-Raycast selection: **1,260 passed, 0 failed, 26 explicit gated skips, 1,286 total**, 121.310 s.
- `pnpm run typecheck` exits **0**; scoped staged whitespace checks pass.
- Main, launcher and command-owner baseline pins stayed unchanged; Main's 11 and launcher's three unrelated additions remain unstaged.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-catalog.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-install.test.ts tests/user-raycast-command-target.test.ts tests/user-raycast-command-target-runtime.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-cross-command.test.ts tests/user-raycast-command-metadata-install.test.ts tests/user-raycast-argument-install.test.ts tests/user-raycast-environment.test.ts
env -u TOCKTEAM_OWNED_CHECK_ROOT NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-*.test.ts
pnpm run typecheck
```

Tests exercise public installer/catalog interfaces in disposable fixtures: separate approvals and decisions, cold selection, distinct creator roots, private state/support/subtitles, updates/recovery/removal, stale/tampered candidates, retained legacy stages, independent previous versions, serialized preparation, actual permission-denied publication, filesystem-boundary publication-fault injection, namespace/receipt/link/corruption refusal, bounded growth and nonexecution markers. Filesystem failure injection restores Node's built-in exports in `finally`. No installed user profile is a fixture.

The final cold-state/subtitle coverage addition passed immediately because it verifies already-implemented behavior; no product change or artificial failing check was needed. It was parent-reviewed after the independent review and is not retroactively claimed as independently reviewed. The earlier independently reviewed 43 cases and product source remain preserved in the review packet.

## Independent Review and Retained Evidence

Independent fresh source review, followed by a focused retained-reviewer check: **`openai-codex/gpt-6-astra:high`**, initial run `ca1b6bae-7148-45c3-8498-66e2af20bf88`, follow-up `88cd4098-62f1-4c80-aff7-1f2df874eae2`. Initial result: 3 P2 findings; final result: **0 unresolved/new findings, OK with notes**. Parent read both complete reports, applied all three mandatory review references and verified the seven unchanged current review pins after the final test addition. The final test-only delta was separately parent-reviewed.

The reviewer ran no commands, tests, jobs, GUI/native/account/network operations or nested delegation, changed no repository/Git/Beads/publication state and did not independently certify parent test logs, HEAD or computed hashes. An initial follow-up request-format error was rejected before launch; the corrected request used the same protocol and unchanged read-only limits. Mission `e57f8b10-3674-4ede-b925-95a4c5ce3fac` is closed after acceptance.

```text
/Users/taowang/.pi/agent/sessions/--Users-taowang-projects-tockteam--/subagent-artifacts/outputs/ca1b6bae-7148-45c3-8498-66e2af20bf88/raycast-install-catalog-review.md
```

```text
/Users/taowang/.pi/agent/sessions/--Users-taowang-projects-tockteam--/subagent-artifacts/outputs/88cd4098-62f1-4c80-aff7-1f2df874eae2/raycast-install-catalog-review-follow-up.md
```

Private pre-slice originals, original and follow-up review packets, final pins and archived RED/GREEN/typecheck logs:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-install-catalog.noindex-Au0SO7
```

## Remaining Gates

Production catalog/selection wiring, exact resolver and fresh permission UI are tracked as open follow-up `tockteam-qwzg.8.13.8`. Actual native-alert cancellation/dismissal, root-search entry, generic menu/scheduler lifecycle, other incomplete SDK families, historical proof recaptures `.7.1`, coordinated root/build/stage `.7.3`, provider/account prerequisites, full Desktop/installed evidence and human acceptance remain open. Synchronous discovery is bounded but not benchmarked; no production hot-path or cache-performance claim is made.

No GUI or visible UI changed, so no new screenshot or Electron restart is requested. Related tests' software process cleanup is not fresh native GUI birth/parent/group certification. No root `pnpm test`, product build/staging, installation update, native dialog, real account/Keychain/clipboard access or push occurred. Goal mode remains inactive and the expanded plan remains incomplete.
