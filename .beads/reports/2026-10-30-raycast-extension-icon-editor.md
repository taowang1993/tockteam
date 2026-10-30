# Retained Extension Icon Editor

The selected extension now has an **Extension Icon** editor in the management
view, including while execution is disabled. It uses the owned catalog, preview
and appearance APIs from `4788c567`. This checkpoint closes only source/CPU task
`tockteam-qwzg.10.3.4.2`; actual guarded Desktop and visual acceptance remain open.

The retained controls provide **Symbol**, **Category**, 32-symbol pages,
**Previous Symbols**, **Next Symbols**, a preview of the selected symbol, the
18 fixed color choices, **Save Icon**, **Use Original** and **Reload Details**.
Color chips display their pinned colors and selected state. Empty results say
**No Symbols Found**. The helper explains that only commands without their own
icon inherit the extension choice. There is no file picker, arbitrary color,
native handle, extension activation or command execution capability.

## State and Lifecycle

- Stable controls retain drafts, selection and focus. The selected installation
  ID and digest establish a new epoch; old callbacks cannot update a replacement
  editor. Temporary missing metadata preserves drafts but withholds writes.
- Catalog search waits 150 ms and retires an old query immediately. Category
  changes and paging use exact echoed requests. Only the selected symbol requests
  a generated preview. Newer symbol/color requests supersede older replies.
- Blocked, detached or hidden controls start no new reads. Initial loading waits
  until the editor is available and resumes after the manager unblocks. Before a
  queued save or reload dispatches, it rechecks connection, visibility, identity,
  pending token and blocked state.
- Save uses the confirmed prior appearance and exact installation/digest. A
  changed saved baseline retains the local draft and requires a reload. A lost
  or mismatched save reply leaves the choice uncertain; retry stays disabled
  until an explicit reload returns confirmed metadata. A failed reload does not
  unlock saving.
- Failed previews are retried for an explicit choice or reload, rather than on
  unrelated state repaints. **Use Original** sends a null reset without preparing
  another image. An unsaved draft over an original baseline cancels locally.
- Confirmed save/reset focuses an enabled control when its former button becomes
  disabled, without stealing a newer focus target. The parent owns a separate
  visibility container so a late widget paint cannot unhide the preferences
  panel.
- The manager applies confirmed appearance metadata without `applyInstallation`,
  retiring an SDK view or closing a command. It retains the independent source
  review already displayed if a selected-only reply omits it. That display cache
  grants no source-build authority; explicit reload and later source actions keep
  their existing fresh authentication.
- Disposal clears timers and retires pending responses. No provider rescan,
  enablement, installation selection or runtime restart is added by icon editing.

## Verification

The typed no-op foundation first left a valid disabled installation's editor
hidden. The corresponding raw failure is retained in
`2026-10-30-raycast-extension-icon-editor-foundation-red.tap`.

Parent and independent review then found concrete timing and interaction gaps.
Their original RED receipts are retained:

| Receipt | Reproduced Behavior |
| --- | --- |
| `*-currentness-red.tap` | A changed saved baseline left Save enabled; detached search and blocked selection still dispatched reads. Three failures. |
| `*-loading-focus-red.tap` | A blocked new identity started loading; empty results showed `1–0 of 0`; focus recovery targeted a disabled saved button. Three failures. |
| `*-query-preview-red.tap` | An old query could paint during debounce; unavailable preview work retried on unrelated updates. Two failures. |
| `*-mutation-owner-red.tap` | A queued mutation dispatched after detachment. The final regression also covers hidden reload dispatch. |

Two other failures remain intact. The first correction run passed 17/19; two
fixtures expected a request to have started even when it was superseded or
disposed before its microtask. The tests now explicitly admit the first request
before checking a late reply. That receipt is `*-dispatch-fixture-failure.tap`.
The parent visibility wrapper then caused a genuine initial-load regression:
its old hidden state blocked the widget before the parent unhid it. The 22/23
failure is retained in `*-visibility-order-failure.tap`; ordering was corrected.
An earlier integration debugging symptom came from a test helper clicking Save
while locating it. That helper was split; it was not treated as a product defect.

Final parent selection: **114/114**, zero failures, skips or cancellations. Raw
TAP is `2026-10-30-raycast-extension-icon-editor.tap`, SHA-256
`6ccbb0d6a640958382d9757eadbcc224604d3659a4331b14011b9ae5b3c0a319`.

The full management-view test drives the actual DOM through real preload, owned
IPC, settings operations, a temporary repository, install catalog, selection
controller, appearance store and image service. Catalog and rasterizer
dependencies are fakes. It covers disabled save, a lost post-persist reply,
explicit reload, another save, reset, preserved favorites/nickname/visibility,
and no command import/open/close or enablement change.

A separate valid synthetic SDK List session keeps the exact List and search-field
DOM nodes and its query through save/reset. After the initial fake open, counts
show no extra open, close, enablement or SDK event. This proves renderer retention
with a synthetic projection, not a running extension or native application.

```sh
.stage/node-runtime/bin/node --experimental-strip-types --test --test-reporter=tap tests/launcher-user-raycast-extension-appearance.test.ts tests/user-raycast-extension-appearance-editor-roundtrip.test.ts tests/user-raycast-extension-appearance-active-view.test.ts tests/user-raycast-renderer.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/launcher-user-raycast-extension-visibility-renderer.test.ts tests/launcher-user-raycast-launcher-visibility-renderer.test.ts tests/launcher-user-raycast-saved-text-actions-renderer.test.ts tests/user-raycast-command-alias-roundtrip.test.ts tests/user-raycast-command-visibility-roundtrip.test.ts tests/user-raycast-symbol-picker-contract.test.ts tests/user-raycast-symbol-picker-ipc.test.ts tests/user-raycast-extension-appearance-preload.test.ts tests/user-raycast-symbol-picker-main.test.ts tests/user-raycast-extension-appearance-roundtrip.test.ts tests/launcher-preload-bridge.test.ts tests/launcher-result-images-renderer.test.ts tests/launcher-installed-command-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check -- . ':(exclude,glob).beads/reports/2026-10-30-raycast-extension-icon-editor*.tap'
```

TypeScript and source/document whitespace checks passed. The raw Node receipts
retain byte-exact indented blank lines, so the scoped whitespace check excludes
only this checkpoint's TAP files. Parent and independent reviews applied all
three references: simplification, security and hardening, and performance.
Final independent review found zero confirmed findings, freshly passed all 23
focused UI checks and passed TypeScript and whitespace checks. Those checks
overlap the parent selection and are not added to its count.

| Reviewed Path | SHA-256 |
| --- | --- |
| `src/launcher-user-raycast-extension-appearance.ts` | `e117495a93febecf46ddf49775e6ee76b3a2f2292d279fa498bfab3af63279ba` |
| `src/user-raycast-renderer.ts` | `1cb114e073c69e400aaaab59d20b7f2d24a8c4635215c2a6af2d261914582823` |
| `tests/launcher-user-raycast-extension-appearance.test.ts` | `c39e5e23595c42ce247fd717f4bec68894525581adb41d6737a27fb9665abc23` |
| `tests/user-raycast-extension-appearance-editor-roundtrip.test.ts` | `dbf9885b4fac06f32fa4ea3264bf7180cf798a21c8b788d07d594a95f8524a3a` |
| `tests/user-raycast-extension-appearance-active-view.test.ts` | `6c1de530acf7fa4c64fb42d7a18043bc0ec1d007b5695b7621abbf3691c5f968` |

## Limits

All UI tests used JSDOM; bundles, where used by surrounding tests, stayed in
memory. No native add-on, OS catalog reader, AppKit, Electron, GUI, actual command,
account, clipboard, installed app or user profile was exercised. There is no new
screenshot or actual pixel, focus, keyboard, native-capacity, teardown or visual
acceptance claim. The required guarded display tool remains unavailable. React
diagnostics do not apply to the touched plain-DOM modules.

The last product CPU build remains nickname-only `d229959e`. This slice performed
no build, package, stage refresh, dependency change, worktree or push. Actual
native artwork/symbol gates and guarded Desktop/editor acceptance stay open.
The original 37 groups / 131 clauses / three exclusions and approved extra
controls remain the full goal, including the 735.324 ms pause, outer proof and
native/provider/fidelity/installed/release/human gates. The historical ledger and
failed native receipts remain unchanged.
