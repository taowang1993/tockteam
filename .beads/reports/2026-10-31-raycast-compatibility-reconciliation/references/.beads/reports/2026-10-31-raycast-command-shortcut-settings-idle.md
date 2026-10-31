# Shortcut Registration After Settings Edits

Follow-up to 12990234, tracked by tockteam-qwzg.10.4.7. Saved command shortcuts now regain registration when the shared selection mutation finishes, including a failed settings write. The callback runs after the changing flag clears; bookkeeping errors cannot replace the original mutation result or failure. Main reuses its existing shortcut synchronization.

## Confirmed Finding

Total: **1 P2 fixed; 0 remaining** in the final parent and independent review. All three references were applied: simplification, security/hardening and performance.

1. **P2 — A settings edit left shortcuts unavailable after returning to idle.** Paths: src/user-raycast-install-selection.ts and src/main.ts. Nickname, visibility and icon stores may call the shared settings changed callback while the selection is busy. Registration synchronization then retires their keys. Without an idle callback, several paths never restored registration. The shared change finally now clears changing and calls the optional onIdle observer, wired by Main to syncCommandShortcuts. No additional catalog scan or settings write is introduced.

## Verification

Two unchanged public regressions failed before the fix and passed afterward: successful and failed nickname writes through the actual Main selection constructor, real selection owner, nickname store, private persistence and registration owner. They confirm busy-time retirement followed by current registration, one intended write, unchanged stored shortcuts and installation enablement, an inert old callback and an effective newly acquired callback. Fixture command files are not imported. Native registration is an in-memory fake.

Parent affected run: **149/149**, no failures, skips or cancellations, across 21 explicit selectors. Independent run: **67/67** across nine explicit selectors, with no raw receipt saved. Parent and independent TypeScript and whitespace checks exited 0. Exact commands, current byte pins and the three untouched RED/GREEN/final receipts are recorded in the sibling JSON proof. Earlier 12990234 reports remain immutable evidence for their stated source checkpoint.

## Remaining Work

The editor and DOM shortcut recorder remain in progress under .10.4.6. Actual OS shortcuts, dialog geometry/focus, notification behavior, Native/SDK/installed acceptance and the guarded Desktop gate .10.4.5 remain open. The supplied extended_display route is unavailable; no Electron, browser, native key or notification was used. No build or package was made. The original 37 macOS groups, 131 clauses, three exclusions, approved extra controls and **735.324 ms** menu-restoration pause remain open. Final native full-byte authentication and no-await publication were not changed.
