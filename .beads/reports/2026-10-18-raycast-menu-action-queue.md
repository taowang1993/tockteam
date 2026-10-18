# Accepted Menu Actions Across Renders

## Result

Source checkpoint **`7735a44b`**, Beads **`tockteam-qwzg.8.14.3`**: an explicitly activated generic menu accepts up to 32 clicks, including its running action. Accepted actions run in order and retain their original callback, revision and click type across later React updates. They await their own native outcomes. A full queue disables native action rows until capacity returns; additional direct Manager admission fails explicitly.

This completes the finite source slice, not the overall Raycast compatibility plan. Saved menu activation, cold snapshots, runtime release/reopening, automatic refresh, broader deadlines, complex icons and live native-row reconciliation remain open under `.8.14`. Actual AppKit interaction, Electron/package loading, screenshot and installed acceptance remain unverified under `.8.14.2.1`. No screenshot was captured. Restart Electron after a later build/install to pick up these source changes; the installed app has not been updated.

## Ownership

- The existing Desktop controller admits only current-generation native rows and current session/extension/owner outcomes. Saturation is bounded at 32 accepted actions. Foreign, stale and malformed clicks cannot use a newly available slot.
- Manager authenticates each click against the current admitted render before placing its identity in the existing action lane. A queued action receives its own native-effect slot only when the preceding action settles; delayed native results retain their captured action-object identity.
- The existing child captures the exact callback at receipt and serializes its execution. An ordered private render acknowledgement allows the child to release old callback maps only after previously admitted clicks have crossed the input pipe. Retained unacknowledged render maps are also bounded at 32.
- Returning null immediately removes the native item and revokes new clicks while accepted callbacks settle. Disable and command teardown revoke the session and stop running and queued work. Failed native cleanup continues to retain custody and block replacement.
- The original Color Picker path and its unsupported native-picker restriction remain unchanged. No new runtime, dependency, third-party execution, actual clipboard, account, Keychain or OS-input effect was used.

## RED and GREEN

The public selected-Main test `reopened menu clicks await earlier work and keep the callback captured before later React updates` failed before implementation because the reopened native snapshot remained `busy: true` after one running click; the agreed behavior requires room for later accepted clicks. Earlier attempts exposed test-observation ordering issues and are not counted as behavioral RED evidence.

Exact RED/GREEN command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 \
  --test-name-pattern='reopened menu clicks' tests/user-raycast-desktop-menu-main.test.ts
```

The final test uses real first-party child code and selected production Main bindings with fake native boundaries. It observes ordered start/end metadata and verifies that queued callbacks retain the state captured before subsequent renders. Additional checks cover rejection recovery, saturation, foreign outcomes, null rendering and Disable.

The deterministic crossed-render test uses a disposable pipe wrapper around the real child, in the same owned process group. It holds an already admitted click until a newer render reaches the Host, then forwards that click before the newer acknowledgement. The fake clipboard receives the original callback value, followed by the new value on a subsequent click. A separate 33-action check exercises acknowledgement reclamation across more than 32 successive renders and awaits independent fake native results.

Final focused command, **29 passed, zero failed/skipped, exit 0**:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-menu-api.test.ts tests/user-raycast-native-action-lifetime.test.ts
```

Final broader command, **1,369 total: 1,342 passed, 27 explicit skips, zero failed/cancelled, exit 0**:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
pnpm run typecheck
```

Typecheck exits 0. Counts overlap and are not additive. This is not the full root suite, product build/stage or an installed smoke. The first sandboxed broader run had ten fixture failures because temporary loopback servers were refused with `listen EPERM`; the approved run outside that restriction passed. The isolated Git fallback fixture also passed outside the restriction. These environment failures are not confirmed product bugs.

Logs:

```text
/tmp/tockteam-raycast-menu-queue-focused.log
/tmp/tockteam-raycast-menu-queue-regression.log
/tmp/tockteam-raycast-menu-queue-regression-unrestricted.log
/tmp/tockteam-raycast-menu-queue-typecheck.log
```

Fixture teardown checks recorded child process groups with `ESRCH` after stopping them, including the crossed-render wrapper and its nondetached child. The isolated native compile/plain-Node-refusal check in the broader run does not prove native GUI or Electron loading.

## Review

**Total confirmed introduced findings: 0.** A fresh independent stronger-model reviewer inspected the seven source/test paths, applied the simplification, security/hardening and performance references, and ran the three changed test files: 23 passed at that checkpoint. It separately reviewed and ran the later crossed-render test: 1 passed. Parent reviewed the final 33-render stress extension and ran the final 29-test selection and 1,369-test broader selection above. Earlier counts overlap and do not substitute for those final commands.

No material behavior-preserving simplification was identified. The three queue representations separately own native admission, Host native-effect authority and private callback capture. Native presentation, tracking, physical input, screenshots, saved activation/refresh/deadlines, installed behavior and full-plan acceptance remain separate open gates.
