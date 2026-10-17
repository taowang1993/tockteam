# Scoped Command Subtitles

## Result and Scope

`tockteam-qwzg.8.12` implements the finite public `updateCommandMetadata({ subtitle })` path for an executing approved command. Source checkpoint: `d28b7039`. The full compatibility plan and goal `4ecedef6-c98c-4d24-9f48-2935877a2657` remain incomplete.

A supplied metadata object may contain only `subtitle`: a well-formed string of at most 512 UTF-8 bytes without NUL, `null`, or `undefined`. `{}` and an undefined subtitle are no-ops with an admitted provider; an omitted whole object is invalid, matching the SDK 2.0.3 required-object signature. Empty strings remain custom values. Null removes the override and restores the manifest subtitle, if any.

The child sends a bounded private data request, not a native effect. Main derives extension, command and digest from the current approved session, checks enablement and current revision/sequence, commits through the existing bounded atomic string store in a separate command-metadata namespace, and acknowledges the actual result. Invalid, foreign, stale and refused requests never report success. Metadata cannot grant a field callback Clipboard/action authority. The inert projection contains only fixed-owner identity and bounded subtitle data; the renderer uses `textContent` and does not rebuild controls.

Overrides survive cold reopen, approved updates and recovery without rewriting manifests or existing SDK LocalStorage/Cache bytes. They remain separated by extension and command and are removed by explicit uninstall. This is not support for multiple simultaneous installations or `launchCommand`.

## Confirmed Findings and Fixes

**Total confirmed findings: 4, all P2, fixed and verified.** The independent reviewer identified items 2 and 3; parent TDD/visible checks identified items 1 and 4. No unresolved confirmed findings remain in this finite slice.

1. **P2 — A retired owner could commit a trailing request from the same output packet.** Impact: subtitle data could change after synchronous teardown had revoked the session. Affected path: `src/user-raycast-manager.ts`. The real-child regression failed with `Retired Write` instead of `Preserve Default`. A per-line current-session guard now stops processing immediately after retirement. **Fixed; regression and related lifecycle checks pass.**
2. **P2 — A fast no-view result could disappear after its launch acknowledgement.** Impact: an already received success or failure message was cleared by the delayed management operation. Affected path: `src/user-raycast-renderer.ts`. Both held-acknowledgement success and failure cases reproduced the loss. A private feedback revision now preserves newer feedback independently of session ownership. **Fixed; button/async-continuation regressions pass, reviewer follow-up found no new defect.**
3. **P2 — The next no-view run's startup subtitle could be discarded.** Impact: metadata persisted correctly but the screen retained its old subtitle until another update/reload. Affected path: `src/user-raycast-renderer.ts`. `ready(A) → outcome(A) → metadata(B) → ready(B)` reproduced `Default` instead of `Second Startup`. Terminal no-view outcomes now retire the previous renderer owner. **Fixed; owner-transition regression and 16 actual repeated no-view runs pass.**
4. **P2 — Ordinary native field keyboard highlights were too faint.** Impact: keyboard focus did not meet the required 3:1 contrast. Affected path: `src/launcher-user-raycast-fields.ts`. Visible measurement confirmed focus and focus-visible were true, outline width was 2px, but contrast was only **2.225:1**. All native fields now reuse the semantic foreground focus recipe already used by file buttons and collection filters, removing duplicate exceptions. **Fixed; the recipe regression passes and the final visible minimum is 11.738:1.**

An optional suggestion to consolidate two approved-bundle reads was not treated as a performance finding or implemented; no measured performance defect justified broadening the private identity-helper change.

## Source Verification

Final focused command: **28 passed, 0 failed, 0 skipped**.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-command-metadata-*.test.ts tests/user-raycast-field-focus.test.ts
```

The checks cover public API shape, immutable values, getter/extra-field rejection, missing/refused/retired providers, exact identities, cold state, update/recovery/uninstall, manifest/local-storage preservation, real private child acknowledgements, field/native-authority separation, corrupt/linked-store refusal, malformed protocol requests, terminal feedback and renderer control/draft/focus preservation. Each confirmed defect above received a failing check before its fix. The initial direct API test's React-resolution setup failure was corrected and is not counted as a product regression.

Related command: **392 passed, 0 failed, 7 explicitly gated checks skipped**. Selections are reported separately, not added to earlier historical totals.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-form-*.test.ts tests/user-raycast-file*.test.ts tests/user-raycast-argument-*.test.ts tests/user-raycast-search-dropdown-*.test.ts tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-application-lookup-*.test.ts tests/user-raycast-clipboard-api.test.ts tests/user-raycast-clipboard-child.test.ts tests/user-raycast-runtime.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-install.test.ts tests/user-raycast-storage.test.ts tests/user-raycast-action-aliases.test.ts
```

The current explicit API-input census and related pure SDK selection also passed **45/45**, including all 17 legacy-alias tests, with the same twelve first-party inputs and five externals. This overlaps the related selection and is not an additional compatibility total.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=15000 tests/user-raycast-action-aliases.test.ts tests/user-raycast-common-shortcuts.test.ts tests/user-raycast-files.test.ts tests/user-raycast-clipboard-api.test.ts tests/user-raycast-launch-input.test.ts tests/user-raycast-launch-context.test.ts
```

`pnpm run typecheck` still exits **2** with the same **15 unrelated TockTutor/Graph diagnostics in six test files**, none in the changed Raycast source/tests. This gate is not waived. `react-doctor . --verbose --diff` exits 0 and reports 100/100 for five selected changed files; that scanner result is not an imperative-renderer, whole-repository, or independent runtime certificate. Scoped whitespace checks pass; an unrelated existing TockTutor whitespace warning was left untouched.

Independent Astra review used the complete exact diff and all three review references. Final follow-up reports **0 unresolved findings**, source inspection only; it performed no tests, builds, GUI runs or edits. The two reviewed P2 fixes were independently re-read. Tests and actual visible verification were performed by the parent.

## Current Visible Evidence

The reusable `scripts/user-raycast-command-metadata-proof.mjs` extends the existing argument/Main/theme/capture helpers. It does not launch a GUI. Both instances were launched exclusively with `extended_display` on display **106**, with isolated data, preserved HOME, mock Keychain and returned owned loopback CDP endpoints. Native placement was off the main display and not focused.

- Selected unchanged production Main state/open/mutate bindings, production preload/IPC/guard, actual first-party SDK child, private storage, Manager and inert renderer.
- **Eight palettes per mode**: built-in dark/light and Navy/Jade/Ember dark/light, deliberately opposing system appearance and reduced motion.
- View commands: nine actual child groups, null/empty/no-op updates, literal markup without HTML/network execution, keyboard/focus/draft preservation, cold command metadata without saved drafts, and long text contained at 320 CSS pixels.
- No-view commands: sixteen actual child groups, two runs per palette in one mounted renderer, each publishing startup metadata before readiness. Every new terminal outcome and real child cleanup was awaited between runs. Fixture support counters belong only to the disposable profile.
- **18 allowlisted screenshots**, each **1512 × 949 CSS pixels at 2× / 3024 × 1898 PNG pixels**. Geometry is CDP-emulated, not a claim about the native window's size. Canonical built-in dark has dark color scheme and no active skin on document or body.
- Minimum subtitle text contrast: **4.833:1**; minimum view-field focus contrast: **11.738:1**. Inherited fonts, exact route/mode/content, state, runtime errors and unexpected requests are recorded.
- **81 accepted metadata notifications**, zero native effects, zero runtime errors and zero unexpected requests.

The fixture holds each child briefly so the native journal can observe it; this is not a latency or rapid-relaunch performance test. Earlier failed focus runs, pre-follow-up captures and a run whose native journal missed one short-lived child are retained unpublished. The observer gap was addressed by longer bounded fixture lifetimes, not by weakening cleanup admission.

Final owned roots **77658** (`10973cab-e73d-4c97-8d55-f8a7d8e6c57e`) and **77964** (`6f6fb924-24c2-4dd3-91de-8e4376a4ddd7`) stopped explicitly: **37 recorded processes, remaining `[]`**. All **25** actual child PIDs reconcile to recorded native births; fresh child PID/process-group checks returned ESRCH. All **312** read-only source pins per run and current compiled input pins matched after STOP. The Manager closed before CDP detachment. An additional broad process-roster inspection was denied with EPERM and is not claimed as evidence; it was not bypassed.

Screenshots and derived `proof.json` were published exclusively/no-overwrite with proof last. Original unpublished proofs were preserved; the derived proof explicitly labels parent-transcribed native STOP evidence and the fresh source/birth/group reconciliation. No historical image or baseline was overwritten.

- Published proof: `.beads/reports/2026-10-17-raycast-command-metadata/proof.json`
- Private final run, source logs and complete journal: `/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-metadata-complete-journal.noindex-HyMuzD`
- Final reviewer artifact: `/Users/taowang/.pi/agent/sessions/--Users-taowang-projects-tockteam--/subagent-artifacts/outputs/8e25752e-8bbc-4da0-90da-a5e53865613d/raycast-command-metadata-review.9b11f9a9.a4832bb6.md`

## Open Gates

This is not full Desktop/Main composition, root-search metadata, generic menus/background refresh, public command-to-command launching, a third-party command matrix, native-effect/native-dialog proof, installed-release verification or human acceptance. No account, clipboard, Keychain or user-app operation occurred. No live installation was updated and nothing was pushed. Restart Electron after the coordinated final build is ready; these screenshots show the isolated preview, not that installed build. The full goal remains open.
