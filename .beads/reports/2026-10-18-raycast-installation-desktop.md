# Raycast Installation Selection — Source Checkpoint

## Result

Saved `ae7a3386b1b0b473e904614655815e2077f55246`: Desktop now connects independently retained extensions to preparation, approval, explicit selection, scoped management and fresh command-launch consent. Selecting an extension does not enable or run it.

**Source acceptance only.** Task `tockteam-qwzg.8.13.8` remains open for its rendered checks. The agreed Tinycast/macOS plan is not complete; Goal mode is inactive. No installed application was updated or pushed.

## Ownership and Behavior

- Main composes `UserRaycastInstallCatalog` and `UserRaycastInstallSelection` with the existing `UserRaycastCommandOwner` / `UserRaycastManager`; no second runtime, plugin or permission framework.
- Legacy current/previous/private/support/cache data remains at the unsuffixed root. Local-folder and separately approved public-source builds use catalog preparation and digest-bound approval; approval leaves the selected installation disabled.
- **Installed Extension** is an inert native picker. **Select Extension** explicitly selects an opaque ID/digest, with validation before teardown and rechecks afterward. Failed cleanup prevents switching/removal. Recovery authenticates the previous namespace before rotation.
- Management and primary launches carry the rendered installation ID/digest. Pending selection is single-flight; unchanged failed selection retains drafts. Actual changes retire old views and reject late frames.
- The production owner resolves exact approved/enabled namespaces. **Launch Another Extension** offers **Allow Once** / **Cancel**, defaulting to cancellation, with an owned parent, abort signal and currentness checks. Permission text contains exact identities/digests, not arguments, context, session IDs or private paths. This SDK confirmation does not sandbox trusted local code.
- Main binding extractors, fixtures and existing proof generators were updated together. The new proof reuses the existing first-party scene, canonical eight palettes, pinned DSH theme sheets, production bindings/preload/IPC and owned-CDP capture helpers.

## Confirmed Findings

**Total: 5 confirmed implementation/review findings. Four are fixed; one performance concern is partially mitigated and remains a non-blocking note.** Independent review identified three of these; the private-error and empty-selection regressions were parent checks. Missing-feature RED checks and fixture/setup corrections are not additional findings.

1. **P1 — Private metadata faults blocked installation management.** A selected or nonselected installation with a non-directory private state path caused whole-roster failure, preventing state-gated Disable/Remove. Affected: `src/user-raycast-install.ts`, production state/IPC. **Fixed:** metadata-store construction now occurs inside the existing per-command guarded read; affected commands report `metadata-unavailable` without hiding authenticated installations. New production Main/actual IPC tests prove management and preservation of unrelated/private bytes. RED: `tockteam-raycast-installation-metadata-management-red.log`; GREEN: `metadata-management-green-2.log`, 28/28. The earlier catalog assertion expecting a whole-inventory exception was intentionally replaced with explicit unavailability plus retained launch refusal and custody checks.

2. **P1 — A published selection with a rejected reply retained the old view.** Refresh could show B in the picker while retaining A's content/session. Affected: `src/user-raycast-renderer.ts`. **Fixed:** compare refreshed ID/digest; use existing retirement and reset review/removal flags on change, preserving drafts only for unchanged selection. The permanent test covers partial publication and late A frames. RED/GREEN: `tockteam-raycast-installation-partial-publication-{red,green}.log`; related renderer checks 24/24.

3. **P2 — Private catalog diagnostics escaped through IPC errors.** Read/select/mutation failures could expose internal installation paths. Affected: `src/user-raycast-ipc.ts`. **Fixed:** finite read/select/mutation error messages, with public IPC regression coverage. RED/GREEN: `tockteam-raycast-installation-private-errors-{red,green}.log`. This does not claim a new global error policy for unrelated older endpoints.

4. **P2 — An empty legacy selection showed an unusable active selection action.** With another retained installation but no current legacy entry, the picker lacked its visible placeholder and **Select Extension** was enabled for an empty value. Affected: `src/launcher-user-raycast-installations.ts`. **Fixed:** explicit **Select an Installed Extension** / **No Installed Extensions** state and a valid-entry check before enabling the action. No evidence showed automatic execution or enablement. RED: `tockteam-raycast-installation-empty-selection-red.log`; final renderer checks pass. The additional empty-selection retry test passed immediately and is coverage, not another finding.

5. **P2 — Repeated full-roster work blocked the Host thread.** Affected: `src/main.ts`, `src/user-raycast-install-selection.ts`. **Partially mitigated:** reuse authenticated mutation results and inventory digests instead of immediately projecting state again or rereading every current bundle through `status()`. The optional snapshot is Host-only, never a renderer/IPC argument; action-time authentication remains intact. Warm eight-install, 4 MiB-per-install probes measured state at 48.6–53.9 ms before and 37.8–43.0 ms after, with after-probe `setImmediate` delay 38.8–44.3 ms. Full-roster work remains synchronous; maximum-capacity/current-and-previous responsiveness is unverified and tracked by `tockteam-qwzg.8.13.8.1`. Do not extrapolate these timings into a latency guarantee.

## Verification

Fresh final command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-*.test.ts
```

**1,324 total: 1,298 passed, 26 explicit gated skips, zero failed/cancelled.** Log: `/tmp/tockteam-raycast-installation-post-review-all-user-checks.log`. The earlier 1,293-pass result predates the review fixes.

Focused final checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 \
  tests/user-raycast-catalog.test.ts tests/user-raycast-installation-main.test.ts \
  tests/user-raycast-installation-renderer.test.ts tests/user-raycast-install-selection.test.ts
pnpm run typecheck
```

**71/71**, zero failed/skipped; typecheck exit 0. Log: `/tmp/tockteam-raycast-installation-review-fixes-focused-green.log`; final typecheck: `/tmp/tockteam-raycast-installation-post-review-typecheck.log`. The additional command `NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 tests/launcher-preload-bridge.test.ts tests/launcher-security.test.ts tests/launcher-window-ipc.test.ts` passed **15/15**, log `/tmp/tockteam-raycast-installation-launcher-boundaries.log`. Counts overlap and are not additive. `git diff --cached --check` passed for the exact 17-file source commit.

The current-source private proof preparation also passed:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node scripts/user-raycast-installation-proof.mjs prepare \
  /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-installation-final.noindex-b3qpHw
```

This is a disposable first-party fixture/runtime build, **not** a root product build, runtime staging, app launch or screen check. Earlier preparation exceeded the existing title limit; that fixture correction is not a product finding. An initial post-fix test also had an incorrect fixture roster count; its failed log is retained, not rewritten.

## Independent Review and Custody

Initial review `4acd8ed3-15a0-4dfd-be9f-69de0d24db9c`: two P1 findings, one P2; BLOCK. Targeted follow-up `033a43d6-2c88-4619-8354-c3e71e6033d0`: zero new findings, both P1 issues resolved, P2 partially mitigated/non-blocking; **OK with notes, source-only**. Both passes applied simplification, security and performance references.

Reviewer tools were read/search only; a diff tool was refused. The parent supplied scoped plain-text diffs, executed checks/probes and generated hashes; the reviewer inspected these artifacts and source but did not independently execute tests or hashing. No guard workaround or broader execution authority was given.

All 17 final review pins matched start/end and the committed/current bytes; the index was empty after save. All 291 unrelated pending-file byte/mode pins remained unchanged. TockTutor source/build checkpoint `5cbb8980`, its committed Main/launcher additions, pending gallery/history/configuration and historical proofs were preserved. No root tests/build/stage, installed smoke, third-party command, account, Keychain, clipboard or OS-input operation occurred in this checkpoint.

Private evidence archive, including 37 immutable verification logs, original/follow-up reviews, probe source, pins, display refusal and source-save receipt:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-installation-selection.noindex-ACqOk0
```

Temporary evidence can be pruned by the system; this report records its measured scope rather than promising permanent temporary files.

## Unverified Gates

`extended_display.launch` refused: **“No eligible extended display. Refusing to open on the main or mirrored display.”** No owned app ID, CDP endpoint, window, screenshot or publication resulted; there was no main-screen fallback or launched GUI tree to stop.

The reusable proof is prepared but **not executed**. Its simulated permission replies/controlled close refusal cannot certify an actual native sheet or its dismissal. No new eight-palette, 320-pixel, long-name, focus, pending/error, contrast or 1512 × 949 CSS / 3024 × 1898 PNG claim follows from source/JSDOM tests or successful preparation. Historical screenshots remain historical.

Remaining: reconnect a secondary display for guarded app-scoped checks and allowlisted publication; separately permitted native-dialog checks; root-search/deep-link and generic menu/refresh work; remaining in-plan SDK behavior; provider prerequisites; coordinated full root/build/stage/installed and human acceptance. Restart Electron only after the updated app is built/deployed; the running/installed application was not changed here.
