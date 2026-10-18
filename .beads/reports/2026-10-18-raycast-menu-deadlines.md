# Raycast Menu Work Deadlines

Source commit **`2118cfbd`** addresses `tockteam-qwzg.8.14.4` under the existing menu parent: 13 exact owned source/test paths, 317 insertions and 29 deletions. The overall handoff objective, expanded Tinycast compatibility plan, menu parent and native/installed acceptance remain incomplete.

## Behavior

An explicitly activated menu now has a 60-second loading deadline and a 60-second deadline for its running action while its native menu is closed. An open, settled menu is exempt. Closing it reapplies the original running action deadline, immediately expiring work already older than 60 seconds. Each promoted FIFO action starts its own deadline; new accepted clicks, unchanged loading renders and repeated tracking notifications cannot renew the current work. Completed loading/actions and retirement clear their timers.

`UserRaycastMenuLifetime` contains this policy. The existing Manager owns it per session, receives only private Main-owned tracking, and uses its existing failure/close path on expiry. That path revokes input and outstanding native-result authority before awaiting whole-process-group cleanup. A late result cannot settle a replacement session with the same callback handle.

The first-party public-AppKit bridge uses ABI 2 and a separate one-entry coalesced tracking channel alongside its existing 32-entry click channel. Filling the click queue cannot consume the tracking slot. Tracking reports the latest open/closed state, authenticated in the Desktop controller by the exact native-handle identity and captured session; it carries no action handle, revision or renderer authority. Boolean tracking deliberately survives newer render generations on the same native handle. Null rendering and close revoke that handle before native cleanup, including when cleanup must be retried.

The existing Color Picker path retains its saved-color restrictions and unsupported system picker. Its public Electron `menu-will-show` / `menu-will-close` events now forward tracking too. Separate current/open menu identities preserve closure of an already open menu across a React render and prevent retired menu objects from reopening another session's exemption.

## Verification

The public hung-action check failed before implementation: after 60,000 mocked milliseconds the expected timeout was missing. The separate tracking check failed because the native factory received no tracking callback. During parent review, a Color Picker check also failed: a settled open legacy menu incorrectly timed out. All three failures were behavioral RED; a temporary strip-only TypeScript constructor syntax error was fixed separately and is not counted as RED.

Initial RED commands:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 --test-name-pattern='hung closed-menu' tests/user-raycast-menu-api.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-name-pattern='native tracking stays' tests/user-raycast-desktop-menu.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-name-pattern='saved-color Electron menu' --test-timeout=30000 tests/user-raycast-desktop-menu-main.test.ts
```

Final focused command, **41 passed / zero skipped, failed or cancelled**, exit 0:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-menu-lifetime.test.ts \
  tests/user-raycast-desktop-menu.test.ts \
  tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-menu-api.test.ts \
  tests/user-raycast-menu-build.test.ts \
  tests/user-raycast-native-action-lifetime.test.ts
pnpm run typecheck
```

The focused selection covers public real-child loading/idle state, closed action expiry, queue saturation without deadline renewal, wrong owner/session/type tracking, native-handle retirement, null/cleanup custody, open-menu exemption, overdue closure, original Color Picker restrictions across a real React render, fake-native late completion versus replacement, and all recorded owned groups stopped with `ESRCH`. Unit clock checks also cover unchanged loading, monotonic elapsed action time, promotion and timer cancellation. The compile test builds a disposable universal arm64/x86_64 module, verifies ABI 2 and proves actual plain-Node construction refusal without creating an application or status item. Root typecheck exits 0.

The final broader all-user/selected-bundled selection passed **1,352 / 27 explicit skips / zero failures or cancellations**, **1,379 total**, exit 0, on the final source. Counts overlap and are not additive. This is not the full root suite.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts \
  tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts \
  tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts \
  tests/trusted-raycast-package-contract.test.ts
```

Logs:

```text
/tmp/tockteam-raycast-menu-deadline-red.log
/tmp/tockteam-raycast-menu-tracking-red.log
/tmp/tockteam-raycast-menu-color-deadline-red.log
/tmp/tockteam-raycast-menu-deadline-focused.log
/tmp/tockteam-raycast-menu-deadline-final-regression.log
/tmp/tockteam-raycast-menu-deadline-typecheck.log
```

## Review

All three mandatory review perspectives are applied: simplification, security/hardening, and performance. The trust boundary is the native Main callback into the exact owned session; a forged or retired open signal must not extend another command's life. No renderer IPC event or extension message can grant tracking exemption. At most two new timers exist per live menu session, and at most one retained native tracking notification is pending.

Total confirmed introduced development findings: **1, fixed before save**.

1. **[P2] Forward Tracking for the Existing Saved-Color Menu.** Impact: applying the new deadline to all menu sessions initially expired a settled Color Picker menu while it remained open. Affected path: `src/main.ts`, legacy Color Picker branch. Status: fixed with owned public Electron menu events; its first-party selected-Main check was RED, then GREEN, including a newer rendered menu while the original remains open. The system picker remains unavailable.

Independent reviewer `/root/menu_deadline_review` applied all three mandatory references and reported **zero confirmed introduced findings** on the final source, including the Color Picker correction. Its separate five-file focused run passed **36/36** and `pnpm typecheck` exited 0. Parent's final six-file selection passed 41/41. Counts overlap. This is a source-only review verdict; real native/Electron/installed acceptance remains open.

## Remaining Acceptance

No actual AppKit tracking/click/keyboard/Option/accessibility, Electron module loading, signed-package or installed-app check has run. The supported guarded extended-display launch capability is not exposed in this thread; no display inventory or launch attempt is claimed. No screenshot was taken or published, and no user app, profile, clipboard, account, Keychain or OS input was touched. No shared product build/stage, full-root suite, installed update or push occurred.

Saved activation/button restoration, idle runtime release, fresh handlers on open, cross-menu runtime queuing, interval parsing/floors/backoff, opt-in refresh scheduling, background effect policy, live-row reconciliation, complex icons and the remaining SDK/dispatch/provider/final matrix requirements remain open. This deadline checkpoint does not satisfy them. The installed app is unchanged; restarting it alone will not load these source changes. Restart Electron after a later appropriately approved build/install.
