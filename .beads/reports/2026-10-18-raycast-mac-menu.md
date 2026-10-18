# Mac Menu Alternates and Typed Actions

## Result

Source checkpoint **`8c5adaec`**, task `tockteam-qwzg.8.14.2`: generic explicitly activated menus now connect production Main to an original first-party, in-process Node-API/AppKit bridge. It uses public `NSStatusItem`/`NSMenuItem` controls, including `isAlternate` and Option modifier masks, rather than private Electron bindings, global keyboard observers or another app/runtime.

The code is saved and source-reviewed. **Actual native presentation, keyboard/mouse, accessibility, Electron loading and packaged/installed acceptance are not verified.** Goal mode remains inactive; the agreed plan and parent menu/refresh feature remain incomplete. No screenshot is claimed. The installed app is unchanged; restart Electron after a later approved build/install, not to pick up these unbuilt source changes.

## Ownership and Behavior

- Existing approval, explicit activation, `UserRaycastCommandOwner`, `UserRaycastManager`, private frames and event validation remain authoritative. Install/enable/discovery creates no menu. Color Picker keeps its original restricted Electron saved-color projection; the native picker stays unavailable.
- The new Host-only adapter accepts bounded inert menu data, current session/revision/owner and generation-bound private action handles. Left/right events reach only current menu items; keyboard's default-left mapping is implemented but not physically tested. Static items and empty submenus are disabled.
- Native title/tooltip, same-line subtitle, sections/submenus/separators, loading indication and shared shortcut parsing are implemented. Named icons use a finite public-symbol allowlist; complex images/tints/paths/URLs and unsupported symbols or shortcuts are not silently granted native authority. The admitted manifest image is resized to a small variant in production Main.
- Native click delivery is bounded to 32 entries. The controller refuses busy/stale callbacks; this is **not** the broader accepted-action/runtime queue. Native tracking defers one replacement snapshot, disables old content and holds the button anchor until closure; full live-row reconciliation remains later work.
- Null render revokes actions before removal without uninstalling the extension. Disable/handoff/update/shutdown invokes scoped native cleanup and child teardown together. Both must succeed before command custody is released; failed cleanup remains retryable and blocks replacement.
- Loading the module creates no `NSApplication`, icon, window or observer. Construction requires an existing Desktop application and the main thread. Compilation uses local Node headers and an Apple toolchain, universal arm64/x86_64 output, bounded time/buffer and temporary publication. The existing `dist/user-raycast/**` include/unpack contract covers the binary; actual signed-package loading remains unverified.

## Confirmed Findings and Fixes

**Total: 3 confirmed safety defects in the uncommitted implementation were fixed before save; independent final review found 0 introduced issues.** These are development-stage defects, not reports of shipped production failures. Missing-feature and setup/compiler failures are not additional findings.

1. **P2 — A refused native close did not block another projection.** Affected: `src/user-raycast-desktop-menu.ts`. A leftover native handle could be reused after cleanup failure. **Fixed:** explicit cleanup-pending custody revokes callbacks and refuses projection until the same close is retried successfully. Public behavior RED/GREEN covers refusal, retained handle, no dispatch and recovery.
2. **P2 — Null-render removal could dispatch a callback during native closure.** Affected: `src/user-raycast-desktop-menu.ts`. The old current model remained authoritative until after `close()`. **Fixed:** current action authority is revoked before AppKit closure; a controlled reentrant-close regression records no dispatch and permits later rendering in the same installation.
3. **P2 — A failed native update could throw out of the native click callback.** Affected: `src/user-raycast-desktop-menu.ts`. The recovery path attempted another failing publication, leaking an exception into the native callback. **Fixed:** failure revokes/closes the menu and reports through a contained Host callback; asynchronous send refusal is also covered. Failed native cleanup still retains its retry handle rather than being silently discarded.

## Verification

RED logs include `/tmp/tockteam-raycast-native-menu-presentation-red.log`, `custody-red.log`, `callback-failure-red.log`, `main-red.log`, and `owner-cleanup-red.log` under the same `tockteam-raycast-native-menu-` prefix. The initial no-op public adapter failed because no rendered menu reached the system boundary, not because an import/compiler failed.

The selected production Main initialization/message/cleanup bindings are exercised with the real first-party child and controller, replacing only native image/menu boundaries. Tests prove alternate data, typed right-click delivery, awaited outcomes, preserved menu lifetime on launcher dismissal, Disable cleanup, callback revocation and failed-resource custody. Recorded real child groups are checked stopped. These are not native mouse/keyboard or screenshot tests.

Focused command, **46 passed / zero failed or skipped**:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-menu-build.test.ts tests/user-raycast-command-owner-runtime.test.ts \
  tests/user-raycast-command-owner-main.test.ts tests/user-raycast-command-owner-proof.test.ts \
  tests/user-raycast-installation-main.test.ts
```

This focused checkpoint preceded only the native converted-text budget adjustment. The final frozen-source combined command recompiles the current native code, verifies both Mach-O architecture slices and actually loads its plain-Node constructor-refusal path **without creating a GUI**:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
pnpm run typecheck
```

**1,361 total: 1,334 passed, 27 explicit skips, zero failed/cancelled; typecheck exit 0.** Counts overlap. Logs: `/tmp/tockteam-raycast-native-menu-focused-final.log`, `/tmp/tockteam-raycast-native-menu-all-user-checks.log`, `/tmp/tockteam-raycast-native-menu-current-typecheck.log`. Exact 16-path staged whitespace check passed. All reviewed byte/mode pins matched before save, and 291 unrelated pending-file byte/mode pins remained unchanged.

## Independent Review

Run `195f4b73-55d4-44b4-9d4c-fd1f65d25352`, `openai-codex/gpt-6-astra:high`: **0 confirmed introduced findings; source checkpoint OK with notes.** The reviewer read the diff, current source, approved supporting definitions and all three review references. Execution and hash checks were parent-supplied, not independently run by the reviewer. Parent also applied simplification, security and performance perspectives; no performance or native-interaction parity claim is made.

Review artifact:

```text
/Users/taowang/.pi/agent/sessions/--Users-taowang-projects-tockteam--/subagent-artifacts/outputs/195f4b73-55d4-44b4-9d4c-fd1f65d25352/raycast-native-menu-review.md
```

Private 16-path start/end pins, scoped diff, preserved report and logs:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-native-menu-review.noindex-VeVVZd
```

## Open Gates

Native acceptance is tracked by `tockteam-qwzg.8.14.2.1`; `.8.14.2` and its parent remain open.

Backspace/forward-delete and other special-key matching are specifically unverified. SDK constants alone do not establish `NSMenuItem` normalization behavior; this is **not** a confirmed bug or permission for a speculative constant change.

Actual AppKit alternates, native click identity, tracking, focus/contrast/accessibility, Electron/module signing/loading, screen geometry/captures, full Desktop/root build/stage/installed and human acceptance remain open. The earlier secondary-display refusal still supplies no main-display fallback or native interaction authority. No real native menu, OS input, third-party execution, account, clipboard, Keychain, user profile or installed-app mutation occurred; no push occurred.

Complex icons, saved activation, refresh scheduling/coalescing, queued accepted actions, broader deadlines/background suppression, full live-row reconciliation and remaining SDK/root-search/deep-link/matrix evidence are not completed by this source checkpoint. Historical screenshots and proofs were not rewritten or re-certified.
