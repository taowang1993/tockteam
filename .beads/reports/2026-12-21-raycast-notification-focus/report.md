# Launcher Notification Focus

[Compare the screenshots](index.html) · [Recorded results](results.json) · December 21, 2026

## Confirmed Finding

One issue was confirmed and fixed.

1. **Medium · Keyboard focus disappeared after a notification action or dismissal.** In `src/user-raycast-toast-renderer.ts`, Chromium moved focus to the document when the launcher disabled the active button. Keyboard users lost their place. In both built-in themes at `629012b0`, each action finished without a focus outline and three dismissals left the document focused. Commit `c94d30f9` focuses the notification before disabling a busy button. It restores an available action, falls back to **Dismiss** when that action disappears, and respects navigation away. All 48 focused tests and the TypeScript check passed.

## Browser Check

The offline Chromium component ran the command presentation of the launcher renderer with the real sample command worker. It used the **Show Session Toast** command from `scripts/fixtures/raycast-keyboard-session/session.js`. The fixture supplies its own React binding, so the driver removed the sample’s redundant import. Playwright used an isolated headless browser, a mock keychain, an explicit built-in theme and no active skin. Each original is 3024 × 1898 pixels from a 1512 × 949 viewport at 2×. The gallery centers the launcher and opens each original at full size.

- In each theme the worker recorded one **Record Primary** and one **Record Secondary** activation. Return and Space both worked. The updated version brought focus back to **Back to Search** on all three ordinary dismissals.
- On a fourth dismissal the driver paused delivery, tabbed from the pending notification to **Actions**, waited at least 1.25 seconds, then delivered the reply. Focus stayed on **Actions**. A pending action that disappears, a failed dismissal, duplicate requests and timer behavior have separate unit coverage.
- The two before runs and two after runs had zero page or worker errors. Chromium logged the existing diagnostic about ignoring `frame-ancestors` in page metadata. It is recorded separately in each run. All four workers exited and the isolated profiles were removed.

Each receipt lists the operation followed by the request, primary, secondary and returned-call counts. The before runs intentionally check the observed focus loss. The new tests in `tests/user-raycast-toast-expiry-renderer.test.ts` failed in four places against the earlier renderer and passed against the fix.

## Repeated Key Presses

The [repeat check](repeat.json) used a single command worker for 64 notifications in each theme. The driver repeated each action and dismissal key while its reply was held. For 512 virtual key presses, the worker received 128 action events and 128 dismissal events, with 64 primary and 64 secondary callbacks. In each theme, the driver tabbed away during 32 actions and 32 dismissals. Every reply respected the new focus. The browser held the notification for up to 10.3 seconds before activation. Both browser sessions exited with zero page errors and zero workers left.

## Exact Verification Commands

Run from the repository root with the staged Node runtime on the path.

```sh
node --test --test-reporter=tap tests/user-raycast-toast-expiry-renderer.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-toast-renderer.test.ts tests/user-raycast-form-navigation.test.ts tests/user-raycast-toast-dismiss-runtime.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
python3 -IB .beads/reports/2026-12-21-raycast-notification-focus/verify.py
```

The last command checks the saved evidence and both Git revisions offline. It does not launch the browser again.

## Scope

This closes the component defect in `tockteam-qwzg.7.33`. The [hands-on checks](../2026-12-21-raycast-menu-keyboard/report.md) retain their recorded status. H08 was skipped at the operator’s request. H09–11 remain paused. This run exercised no physical keyboard, VoiceOver speech, Desktop installation or release approval.
