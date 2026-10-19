# Form Entry Focus

Opening a Form now focuses its first available field unless the extension requests another field. An initially empty form retains its pending entry focus until a field arrives. A replacement form or new command session gets its own entry focus. Ordinary updates preserve the user’s current field, draft and caret after entry has been handled.

Source checkpoint: d265f5426bdb7c485bf7f1c0d9a48484097286e6. Beads tockteam-qwzg.8.3.13 covers this finite source/DOM step. Proof: .beads/reports/2026-10-19-raycast-form-entry-focus.json. Full Forms and the 37-group compatibility objective remain incomplete.

Total confirmed findings in this slice: **1**.

1. **P2 — Default Forms did not focus their first available field.** Affected path: src/user-raycast-renderer.ts:453. A form without autoFocus or an increased ref request left focus outside its fields. Status: fixed and verified at source/DOM scope; native and installed behavior remain unverified.

The existing form record owns one pending bit. The default runs after explicit focus requests, uses current displayed shell/field order and skips disconnected, disabled or hidden controls. Empty or blocked defaults remain pending. Adding another form preserves a currently focused field. Arrow navigation reuses the same eligible-field order; there is no new UI layer, dependency, style or native authority.

The nine new cases include three public RED/GREEN steps for initial entry, a same-session replacement and simultaneous pending forms in changed displayed order. The remaining cases cover initially empty forms, autoFocus/ref precedence, pending password values/carets, outside focus after consumption, a second form, visible Dropdown focus and an independent new session. The JSON distinguishes intermediate source states from the committed baseline. Existing test assertions were adapted for the intentionally added focus callback; stale controls, edit/action ordering and exact date/zone values remain checked.

Final parent verification passed **208/208**, with no skipped, failed or cancelled tests and exit 0:

    .stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-form-entry-final-focused-corrected-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-form*.test.ts tests/user-raycast-field-focus.test.ts tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-dropdown-images-renderer.test.ts tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-command-owner-renderer.test.ts tests/user-raycast-renderer.test.ts

Direct compiler verification exited 0:

    .stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-form-entry-final-types-corrected-20261019 node_modules/typescript/bin/tsc --noEmit --pretty false

Independent review applied all three simplification/security/performance references and passed **97/97** tests on the same final source/test hashes with exit 0 and no unresolved source finding. Counts overlap. Node 24.20.0 / SQLite 3.53.4 was used. Two write:false browser graphs retain the same inputs and zero external imports; minified renderer size changed by 439 bytes and launcher by 467 bytes. These are in-memory compile checks, not product staging. All 13 recorded wrappers/root groups and 258 reported fixture command groups return ESRCH; a complete independent child-launch journal is not claimed.

Actual guarded screenshots, painted/native focus, keyboard/IME/accessibility, real-command, signed/installed and human acceptance remain unverified. No supported extended-display guard was exposed and no GUI was launched. Full activation/repeat/horizontal keys, searchable actions and window-resume focus remain open; the public view.focus() method still targets Back. No React source changed, so no React Doctor score is claimed. The installed app is unchanged; restart Electron after a later verified build/install.
