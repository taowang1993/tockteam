# Generic Menu Data and Typed Clicks

## Result and Scope

Source checkpoint `ef4fa159`, task `tockteam-qwzg.8.14.1`: the existing SDK/child/manager path now carries generic `MenuBarExtra` sections, submenus, separators and bounded primitive presentation, including serialized shortcuts and alternate metadata. Current menu callbacks receive an exact `left-click` or `right-click`; ordinary actions still receive no arguments. Asynchronous completion/rejection stays owned by the original session/revision/action.

**This is API/transport acceptance, not a working generic native menu.** Main's Color Picker allowlist and saved-color filtering remain unchanged. The parent `tockteam-qwzg.8.14` still needs native presentation/ownership and opt-in bounded refresh. The overall agreed plan is incomplete and Goal mode remains inactive.

## Boundaries

- Reuses `UserRaycastManager`, private frames and the existing event channel; no new runtime, plugin, renderer or RPC channel.
- One menu root or an empty/null render; at most 256 items, 512 menu nodes, eight nested submenus, a structural depth of 16 and 64 KiB of menu text. Individual text/shortcut/icon-string budgets are explicit; existing frame limits remain intact.
- The Host accepts typed clicks only for current menu-item handles in a menu session. Busy, stale, foreign-session and view-action borrowing fail before callback execution.
- Caller-supplied menu handles, duplicate handles, sparse/accessor data, unrelated controls and oversized/deep projections are refused. Static items acquire no callback.
- Legacy Color Picker actions keep their default left-click contract. No new native effect is enabled.

## Confirmed Findings

**Total: 1 confirmed in-scope provenance defect, fixed.** Missing generic APIs/bounds were the requested implementation gaps, not additional product findings.

1. **P2 — A static menu item could advertise a caller-supplied action handle.** Affected: `src/user-raycast-child.ts`. The existing primitive-prop path could publish an `actionEventId` without registering a private callback, making a static row appear actionable and fail on dispatch. The generic-menu regression reproduced acceptance of that forged handle. **Fixed:** serialization rejects caller-supplied menu handles before publication; the private runtime remains their only creator. The permanent public-runtime test now rejects the candidate projection, and legitimate callbacks still work. This is not a claim that approved local programs are filesystem/network/process-sandboxed.

## TDD and Verification

RED evidence:

- `/tmp/tockteam-raycast-generic-menu-api-red.log`: two intended failures, missing Submenu/Separator and typed click behavior; both owned fixture groups stopped.
- `/tmp/tockteam-raycast-generic-menu-bounds-red.log`: five intended missing-boundary failures.
- `/tmp/tockteam-raycast-generic-menu-provenance-red.log`: caller handle and strict projection regressions.

Final focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 \
  tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-event.test.ts \
  tests/user-raycast-menu-projection.test.ts tests/user-raycast-menu.test.ts \
  tests/user-raycast-runtime.test.ts tests/user-raycast-detail-api.test.ts \
  tests/user-raycast-action-callbacks.test.ts
```

**30 passed, zero failed/skipped**, `/tmp/tockteam-raycast-generic-menu-focused-green.log`. Real first-party fixtures prove typed values, async rejection/retry, busy/stale/cross-session refusal, zero-argument ordinary actions and the existing Color Picker contract. Recorded fixture process groups are checked stopped during teardown.

Broader command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
pnpm run typecheck
```

**1,351 total: 1,324 passed, 27 explicit skips, zero failed/cancelled**; typecheck exit 0. Logs: `/tmp/tockteam-raycast-generic-menu-all-user-checks.log`, `/tmp/tockteam-raycast-generic-menu-final-typecheck.log`. Counts overlap and are not additive. A preliminary union-typing error was corrected with the existing `value?: never` convention; it is not another product finding. Exact eight-path staged whitespace check passed.

Parent review applied simplification, security and performance references: current handle provenance and bounded data precede dispatch, ordinary actions retain their semantics, and menu validation adds no unbounded work or dependency. This slice was parent-reviewed, **not independently reviewed**. The earlier independent selection review does not certify these later changes.

Private source pins/log archive:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-generic-menu.noindex-6OJdjb
```

All 291 unrelated pending-file byte/mode pins matched before save. No user profile, installed app, historical screenshot, dependency or AGENTS/configuration file was changed; no push occurred.

## Remaining Gates

No GUI/native menu was launched or photographed; the secondary display is unavailable. No new screenshot, actual OS click/keyboard, dialog, clipboard/account/Keychain, full Desktop/root build/stage/installed or human acceptance is claimed.

Primitive menu data does not establish native rendering, shortcut handling, complex icon support, Option alternates, saved activation, metadata publication, queued native actions or refresh scheduling. Electron 42's public menu-item options do not expose `isAlternate`; later work must resolve or explicitly report that limitation, not silently ignore it. Main still admits only the existing Color Picker saved-color projection. Continue those missing implementation slices rather than treating this source foundation as completion.
