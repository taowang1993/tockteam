# Known Cross-Extension Command Launches

## Finite Scope

Source **`05d8bf4f`** completes only `tockteam-qwzg.8.13.6`: the existing command owner can dispatch between independently approved **Host-known** installations after fresh explicit Host consent. Actual first-party children exercise the public `launchCommand` SDK through the existing Manager and selected production Main factory. No second runtime, plugin system, renderer authority or data migration was added.

**Production inter-extension launching remains unavailable:** Main does not yet supply the installation resolver or permission-alert provider. Persistent multi-install custody, installation selection and real permission UI remain separate open work. The existing production denial is preserved; this checkpoint must not be advertised as a complete end-user feature or parent `.8.13` completion.

The `@raycast/api@2.0.3` declaration requires exact extension/owner-or-author addressing and a permission alert for another extension. It resolves at launch, not completion. The implementation independently follows those semantics; no Tinycast implementation is imported.

## Ownership and Approval

- Namespace fields are bounded SDK intent, never source authority or filesystem selectors. Source identity remains the Manager-captured extension/command/digest/session. A resolved target independently passes installed approval, enablement, command/input validation and exact namespace matching.
- An absent consent provider, rejection, non-boolean result or anything other than strict `true` refuses dispatch. Each separate launch requests new consent; installation approval and a previous grant are not substitutes.
- Approval display records are frozen, digest-bound and omit argument/context values, storage locators and executable selectors. Source and target are rechecked after held consent and before retiring the caller. Broken or changed targets leave the caller intact.
- Approval occupies the existing pending transaction/transition. The two occupied-slot/eight unsettled-transaction bounds and failed-cleanup custody remain. Existing SDK cancellation/deadline aborts release the pending transition; a late affirmative reply cannot start a command. The existing **ten-second SDK budget includes this approval wait**; no official Raycast latency limit or native-sheet dismissal guarantee is claimed.
- A committed same-lane handoff may retire its caller without fabricating a success receipt. Background work can acknowledge its actual start while the caller remains visible. Each slot and Main factory receives its captured installation; a target's later sibling launch and all environment/storage/metadata stay in that target, never the global primary.
- Approved extensions still execute as trusted local programs, **not OS sandboxes**. This SDK permission rule does not confine arbitrary approved code's account-level filesystem/process/network access.

## Confirmed Interim Findings

**Total: 2 P2 ownership/approval findings, reproduced and fixed before commit.** The original absent feature, a stale extracted-factory fixture and a nullable assertion-message type error are not extra product findings.

1. **P2 — An unrelated manual start bypassed a pending transition before it owned a new slot.** Impact: another primary launch could retire the caller while cross-extension consent was still pending. Affected: `src/user-raycast-command-owner.ts`, launch admission. The real-source test failed RED with `Missing expected rejection`; admission now rejects an unrelated start whenever a transition is pending, including its pre-slot approval phase. Normal source-owned committed startup chains retain their existing finite behavior.
2. **P2 — A queued permission callback could run after its source window became non-current.** Impact: a stale Host permission prompt could be opened even though later checks correctly prevented execution. Affected: the deferred approval callback in `src/user-raycast-command-owner.ts`. After correcting the observer to read real Manager output independently of visible-window delivery, the test failed RED with one prompt instead of zero. Currentness is now checked inside the microtask immediately before invoking the provider.

## Verification and Review

- **23 focused checks passed**, 0 failures/skips, including a real ten-second unanswered-consent timeout and **34 software-recorded groups stopped/ESRCH**. These are API/process cleanup checks, not fresh native GUI birth/parent/group certification.
- Completed full user-Ray­cast selection: **1,216 passed, 0 failed, 26 explicit gated skips, 1,242 total**, 112.977 s. Counts overlap focused selections and are not additive.
- `pnpm run typecheck` exits 0; scoped diff checks pass. Main staging included only the two-line per-runtime install substitution; all 11 unrelated Main additions and three unrelated launcher additions remain unstaged and unchanged.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 tests/user-raycast-cross-command.test.ts
env -u TOCKTEAM_OWNED_CHECK_ROOT NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-*.test.ts
pnpm run typecheck
```

Coverage includes strict/default/refused consent, held foreground/background source custody, exact namespace rejection, missing/disabled/unapproved/changed targets, invalid inputs, owner/window loss, source disablement, late grants, repeated fresh consent, immutable display data, private-state/environment isolation, actual-start acknowledgement followed by an independent successful terminal outcome, and the external target's own sibling. Existing same-extension, eight-pending-chain, cleanup retry and per-runtime native-policy regressions also passed.

The fixture separately observes real Manager messages and visible Main delivery, so a window that disappears cannot hide a terminal result from a test. Native/read adapters remain first-party refusing/fake boundaries; no OS effect or third-party module ran.

Independent fresh source review: **`openai-codex/gpt-6-astra:high`**, run `60d6d7b0-04c7-4cfb-8090-fd9479e011e9`, **0 confirmed findings / OK with notes**. All three mandatory review references were applied. The reviewer ran no commands, tests, jobs, GUI or native operations, changed no repository files, and did not independently certify the parent logs or pins. Parent read the full report and verified all ten reviewed pins unchanged afterward. Mission `eae38cbb-3488-4b0b-9595-54885a21dd19` is closed.

```text
/Users/taowang/.pi/agent/sessions/--Users-taowang-projects-tockteam--/subagent-artifacts/outputs/60d6d7b0-04c7-4cfb-8090-fd9479e011e9/raycast-cross-command-review.md
```

Private pre-slice originals, scoped Main patch, reviewed diff/pins and twelve verification logs:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-cross-command.noindex-sQUZn6
```

## Open Gates

Persistent independent installation ownership and selection, production consent UI and real native-alert cancellation/dismissal, generic menus/refresh and other incomplete SDK families remain open. Historical proof waits `.7.1`, coordinated root/build/stage `.7.3`, provider/account cleanup, permitted full Desktop/installed evidence and human acceptance remain unverified. No source-only review or first-party fixture waives them. No GUI/installed app was launched, user profile changed, account/Keychain/clipboard accessed, push performed or restart requested. Goal mode remains inactive.
