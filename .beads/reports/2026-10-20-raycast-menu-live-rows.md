# Live Native Menu Rows

Source commit `d9a77534` implements immediate row reconciliation through the existing Desktop menu controller and original public-AppKit module, now ABI 6. This completes the finite source scope of `tockteam-qwzg.8.14.12`; actual native presentation and the full 37-group implementation remain incomplete.

## Result

The Host now publishes fresh settled rows and callbacks while the menu stays open. The native source updates the attached `NSMenu` in place rather than disabling its rows until reopening. Stable action IDs retain their item objects during reordering; non-action rows use positional kind identities. Insertions, removal, nested menus and changes to title/subtitle, tooltip, shortcut/modifiers, Option alternate, image, enabled state and callback identity pass through the same bounded snapshot.

The status button alone keeps its current title/image/width until root-menu closure, preserving its anchor. The latest deferred snapshot replaces the previous one; the attached root menu is retained. Optional row artwork reserves an owned transparent 16-point image slot while loading or unavailable. These statements describe the implemented source path; actual AppKit tracking, layout and anchor behavior have not been exercised.

Loading keeps the last settled row appearance under a fresh inert prepared generation. It never restores an old JavaScript callback. A click maps through the existing unique semantic path/label/shortcut identity to a callback declared by the current revision. Matching FIFO work can run even during loading, including Stop/Cancel-style actions; the first unmatched click and the work behind it remain queued. A settled mismatch retains the existing disabled reopen affordance. Null, disable, cleanup failure, stale generation/owner and accepted-action ownership keep their existing rules.

Native item removal clears target, selector, represented identity and enabled state recursively. A reused item receives all current properties, including nil/empty values, rather than retaining old subtitle/image/shortcut state. Native invocation checks the item's generation against the current snapshot. The existing 512-node, 256-item, eight-submenu-level, text/image/work and 32-action bounds remain in place. The shared C++ reconciliation loop is 20 lines and adds no product helper, runtime, dependency or permission framework.

The implementation uses public [NSMenu item mutation APIs](https://developer.apple.com/documentation/appkit/nsmenu). Those APIs and a successful compile do not prove tracking-time UI behavior on the target macOS build.

## Verification

The following final, disjoint parent selections passed **157/157** with no failures, cancellations or skips:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-live-final-20261020-c --test --test-concurrency=1 --test-timeout=90000 tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-menu-live-runtime.test.ts tests/user-raycast-menu-prepared-main.test.ts tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-menu-idle-main.test.ts tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-build.test.ts tests/user-raycast-menu-reconcile-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-live-refresh-20261020-final-b --test --test-concurrency=1 --test-timeout=90000 tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-desktop-menus.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-menu-projection.test.ts tests/user-raycast-menu-event.test.ts tests/user-raycast-menu-action-keys.test.ts
```

The first selection passed **87/87** and includes private arm64/x86_64 universal ABI 6 compilation and plain-Node constructor refusal before any existing Desktop application. The second passed **70/70**. Final global typecheck exited 0:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-live-types-20261020-final node_modules/typescript/bin/tsc --noEmit
```

An independent seven-file selection passed **51/51**, overlapping the parent selection. Its manifest and exact command are in the adjacent JSON proof. It covered the final controller/native source and the corrected idle test. The later roster assertion migration was reviewed separately and passed in the final parent selection; it was not included in that independent run.

The new actual first-party React command runs in the existing private command-owner fixture with a fake native adapter. It verifies loading with an empty current tree, retained settled appearance, fresh row/submenu/order/text/shortcut/icon projection, current versus removed callback closure metadata, stale-generation suppression, open-runtime retention and retirement on closure. It makes zero actual native calls.

The new C++ harness executes the exact shared reconciliation loop against inert objects: insertion/removal/reorder, field replacement/no-op, nested recursion, empty transitions, duplicate-key one-use, positional non-actions and a 512-row permutation. All **seven cases** pass in one test. It links only the standard library and does not exercise the Objective-C port, AppKit setters, image decoding, tracking or pixel layout. The 512-row generic algorithm case is not a claim that public menus admit 512 actions.

## TDD and Review

Two public controller checks failed for their intended missing behavior before implementation, then passed:

```sh
.stage/node-runtime/bin/node --test --test-name-pattern='fresh settled rows replace' tests/user-raycast-menu-prepared-controller.test.ts
.stage/node-runtime/bin/node --test --test-name-pattern='a loading render keeps settled' tests/user-raycast-menu-prepared-controller.test.ts
```

The first failed because the published generation remained the prepared one while tracking; the second failed because loading erased the last settled rows.

Total confirmed defects found during development: **1**, fixed before saving:

1. **P2 — Retained loading rows blocked current actions.** `src/user-raycast-desktop-menu.ts` initially held every prepared click until `isLoading` became false, even when the loading render already declared the matching callback. This prevented actions such as Stop Loading/Hide from ending loading and caused two existing Main behavior checks to time out. A new public `retained loading rows can invoke` check failed before the fix. The controller now dispatches the matching FIFO prefix under the current revision and retains unmatched work in order. The targeted check, both existing Main checks and all final selections pass. **Fixed and verified.**

The planned live-row/loading feature gaps are not counted as introduced defects. The independent reviewer applied all three required simplification, security/hardening and performance references and found no remaining confirmed defect.

Pre-final corrections are kept separate from product findings: the new runtime fixture initially expected the old loading generation and used the wrong Cmd+Shift bitmask; these were corrected before its first run. A TypeScript assertion narrowed a test array to `never[]`; the assertion was corrected. Two old idle/roster tests expected the Host to publish frozen button text after a new runtime was ready; their expectations now require fresh data/generation while preserving old-group retirement, current actions and late-close custody checks. Actual status-button deferral belongs to the native adapter and remains unverified visually. Earlier failing selection counts are historical, not the final result.

## Cleanup and Remaining Work

The parent one-time audit at `/tmp/raycast-menu-live-process-audit-20261020.json` checked 11 terminal wrappers/root groups (33 positive/negative ESRCH probes) and 133 logged disposable-root receipts with device/inode identities and absent paths. Fixture tests assert their own group teardown. The pure native helper and independent reviewer separately reported their wrapper/group cleanup; those checked IDs were not re-probed by the parent. This is owned-fixture evidence, not a complete historical descendant PID journal.

No actual AppKit menu/image/Finder operation, Electron/browser GUI, account/clipboard/Keychain/OS-input effect, selected third-party command, product build/stage, installed update or push was performed. There was no fresh display inventory and no raw/foreground launch fallback. The required extended-display controls remain unavailable in this thread, so no screenshot was produced. Restart Electron after a later permitted build/install to exercise the UX change.

Native SVG remains a separate open gap. Apple documents [NSImage loading of supported formats](https://developer.apple.com/documentation/appkit/nsimage/init(data:)) and [direct registered representation types](https://developer.apple.com/documentation/appkit/nsimagerep/imageunfilteredtypes), but this does not establish a runtime SVG decoder for the target system. [Xcode SVG asset support](https://developer.apple.com/documentation/xcode-release-notes/xcode-12-release-notes/) is asset-catalog support. No private CoreSVG, extra renderer/framework or speculative always-unavailable path was added. The SVG investigation was read-only.

Actual AppKit tracking-time mutation, submenu behavior, removal/highlighting, reserved icon slots, text/image pixels, shortcut/Option/mouse/keyboard/accessibility, deferred anchor behavior, performance and Electron/signed/installed loading remain unverified. No native latency or fidelity guarantee follows from the bounded fake tests. Full image/menu/compatibility/release parents remain open. The ledger still has 37 unique requirement groups with completion and requirement-audit flags false.
