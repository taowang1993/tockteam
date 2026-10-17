# Raycast Proof Wait Audit

## Status

Source correction: **`f988f170`**; bounded native-observation follow-up: **`b31d56af`**. `tockteam-qwzg.7.1` remains **open/in progress**: corrected source and the finite common-shortcut follow-up are not a revalidation of every historical proof, full Desktop composition, installed behavior or the expanded compatibility plan. Goal mode remains inactive.

The user-approved TockTutor repair separately cleared all 15 original type diagnostics in `8b4a331a`; the isolated installer-test follow-up is `19086c4e`. Current `pnpm run typecheck` exits 0. Do not treat older recorded exit-2 results as the current barrier or silently rewrite their historical logs.

## Confirmed Findings

**Total: 2 confirmed P2 proof-harness findings, fixed in source.** Neither is a claim that the corresponding product API is broken.

1. **P2 — Promise-returning predicates could advance a proof before Host state became true.** Impact: an asynchronous `page.waitForFunction` predicate can satisfy the installed poller on Promise truthiness rather than repeated eventual boolean results. Affected: 28 original call sites in six scripts. Parent source/embedded-code census: Open With 5, shared Open/action flows 10, FilePicker 1, command metadata 1, common shortcuts 1, legacy extension settings 10. The regression failed RED for all 28, including the embedded Playwright CLI body. Fixed with `scripts/user-raycast-proof-waits.mjs`: explicitly awaited reads, strict booleans, finite eight-second budget, an earlier supplied deadline, refusal propagation, timer cleanup and suppression of late retries. Five user-Ray­cast preparers now require the new helper in their frozen source pins. Ordinary synchronous DOM predicates remain unchanged.
2. **P2 — A previous successful action could satisfy the next action's terminal wait.** Impact: merely checking the last message's outcome/success did not prove a new command receipt. Affected: `scripts/user-raycast-common-shortcuts-proof.mjs`, shared website Open flow and Open With settlement. The actual common-shortcut closure failed RED with only one read while the next receipt appeared on the third. Fixed with exact current outcome counts and success/failure checks; previously untracked Show Form/error actions now have their own receipt waits. These changes never acknowledge a native effect or confer native authority.

The new source-pin requirement initially changed which rejection surfaced for a deliberately mixed proof-mode request. The related existing regression caught that; pure mode validation now precedes pin checks, still before any fixture work. No test expectation was weakened.

## Source Verification

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=20000 tests/raycast-proof-waits.test.ts tests/user-raycast-*-proof.test.ts
pnpm run typecheck
```

Final proof selection: **54 passed, 0 failed/skipped**. The final combined test-repair/proof/installer selection passed **111 with 0 failures and 1 explicitly gated skip (112 total)**; selections overlap and are not additive. All seven edited proof/helper scripts also passed `node --check`, without execution of their bodies. Tests cover repeated false reads before true, exact argument forwarding, refusal, non-boolean results, an unresolved IPC read, original/invalid deadlines, late-result suppression, the finite budget and the actual stale-outcome closure. Parent review applied all three required references: simplification, security/hardening and performance.

A low-cost `openai-codex/gpt-6-luna` source-only census ran independently, without tests, jobs, GUI or edits. Its `fd EACCES` was reported and handled by direct reads of explicitly supplied paths, not another launcher. Its launcher-settings count of four was contradicted by the current file; the parent rejected that portion and independently verified ten embedded sites. The child's original report remains unchanged. This is not an independent approval of the implementation or complete census.

## Private Guarded Preview

Reused the existing `prepareCommonShortcutsPreview` / `captureCommonShortcutsPreview`; no new GUI launcher or temporary reusable script was introduced. Actual first-party child → Manager → existing inert renderer, no third-party extension execution or native effects:

- Source `f988f170`, 478 frozen source pins all matched after STOP.
- All 17 synthesized common shortcuts, three app-scoped keyboard samples, exact current terminal waits, preserved focused form/search drafts and one mounted root.
- **20 successful callbacks; 39 terminal outcomes (38 success, one expected callback error)**. Zero native calls, runtime errors or unexpected requests.
- Three private captures at **1512 × 949 CSS / 2× / 3024 × 1898 PNG**; explicit built-in dark, no root/body skin, sandboxed renderer. Physical extended display 107 remained 1366 × 994 at x1512/y30; CDP geometry emulation was recorded, not passed off as physical geometry.
- Owned ID `041bf5c7-c067-4411-8175-a32da5f36bec`, root 35981; guarded STOP recorded six native births, remaining `[]`. Child group 36061 matched the native birth journal and fresh PID/group absence checks. STOP evidence is explicitly parent-transcribed from the tool, not capture-script self-certification.
- **Not published or accepted as complete release evidence:** the short-lived child's native parent/group row was not retained in a fresh status snapshot. Its birth and stopped group are recorded, but a complete birth/parent/group audit must not be inferred. The original `cleanupPending`/`publication:false` proof was not rewritten; the separate final audit states this limitation.
- The inspection-only root 35867 also stopped (one recorded process, remaining `[]`); the first inspect request without the required executable started nothing. No app or delegate remains active.

Private original inputs, proof, images, STOP transcript and audit:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-proof-waits-common.noindex-c7p0Ju
```

The earlier six-script source snapshots, census and RED/GREEN logs are retained separately:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-proof-waits.noindex-Abg4rp
```

## Observed Follow-Up

A second, separately clocked run at `b31d56af` closes the first preview's native-observation gap. The existing common-shortcut capture accepts an explicit `nativeObservationBeforeStop` input: only a successful capture temporarily retains its already-owned child for fresh native status, then the controller stops the whole app **before its unchanged original deadline**. Default and failure cleanup remain unchanged. The actual cleanup block failed RED (premature child close), then passed all three success/failure/default cases; no new launcher, worker protocol, app authority or lifetime extension was added.

Owned ID `bb4490a4-9793-414b-8c4b-fb80f6127855`, root **36663**, display107. Fresh native status retained child **36720**, parent36663/group36720, birth `Sun Oct 18 07:43:06 2026`, observed at `2026-10-17T23:43:16.214Z` under the same reviewed runner revision. All five recorded processes stopped, remaining `[]`; fresh PID/group absence checks matched. Manager cleanup completed. All 478 source pins and loaded renderer/Main inputs still matched after STOP.

The fresh preview repeated the same 17 synthesized shortcuts/three app-scoped samples, 20 callbacks and exact 39 terminal receipts with one expected error, zero native effects/errors/requests, and identical canonical-dark screenshot bytes. Three explicitly allowlisted images were published exclusively through the existing transactional helper, **proof.json last**. The original unpublished proof remains unchanged; the shared proof is explicitly derived and includes the parent-transcribed native status/STOP receipts and audit.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-proof-waits-common/proof.json
```

Private original clocks, inputs and receipts:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-proof-waits-observed.noindex-A3SCRo
```

This accepts only the finite common-shortcut awaited-outcome/cleanup follow-up, **not** the rest of `.7.1`, full Desktop, native effects, installed behavior or human acceptance. The first private preview and its limitation remain preserved above, not rewritten into this run.

## Outstanding Gates

Re-run every affected flow with current source and complete native observation before relying on its historical wait assertions for release. This includes shared Open-derived push/pop/shortcut/style/file/application/Trash paths, Open With, FilePicker and metadata. Preserve historical proofs; neither blanket invalidation nor silent acceptance follows from this audit.

`launcher-extension-settings-proof.mts` still contains a legacy direct Electron/CLI path and third-party runtime follow-up. Its ten source waits are corrected, **but that script was not run and is not authorized by this fix**. A guarded, owned replacement/reuse path and applicable execution approvals are prerequisites for any new acceptance.

Root tests/build/staging remain reserved for the final coordinated barrier under `.7.3`; the installer test now uses a disposable recording fixture, not a real install in the dirty checkout. Multiple installed identities/inter-extension permission, generic menus/scheduling, other incomplete SDK families, native dialogs, real-command/account approvals, full Desktop/installed evidence and human acceptance remain open under the unchanged expanded plan. No push, live app update, Keychain/clipboard use, OS input or Raycast handler takeover occurred.
