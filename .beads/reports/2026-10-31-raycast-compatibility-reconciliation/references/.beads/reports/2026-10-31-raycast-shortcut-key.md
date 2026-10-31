# Convert Recorder Key Events

October 31, 2026. Base: `7c605a60471d754f88555639d1bf7ac59f9e8f12`. Beads: `tockteam-qwzg.10.4.6.2`. This is the pure keyboard-event conversion primitive for the explicit recorder. It has no listeners, persistence, pause lease, Host authority, or UI consumer yet.

The converter reuses `normalizeLauncherCommandAccelerator` for canonical spelling and reserved-key policy. It handles modifiers, shifted punctuation, physical fallback for Option-generated/dead/non-ASCII characters, recognized numpad positions, and function keys. Repeat, composition, modifier-only, unidentified, unsupported media/Fn, unsupported keypad, and non-bindable events return no shortcut. The reserved Root shortcut remains rejected. Throwing event getters fail closed.

## Confirmed Findings

Total: **2 confirmed P2 findings, fixed; 0 remaining in this slice**.

1. **P2 — Space physical fallback was missing.** Affected path: `src/user-raycast-command-shortcut-key.ts`. A non-breaking-space `key` with `code: Space` was rejected even with a supported modifier combination. The added public case returned undefined instead of `Command+Alt+Space`. Mapping physical Space fixes it, while the single-Alt reserved combination still fails. Fixed and independently reviewed.
2. **P2 — An unsupported keypad position could become a different shortcut.** Affected path: `src/user-raycast-command-shortcut-key.ts`. `NumpadEqual` with `key: =` fell back to the ordinary equals key and returned `Command+=`. Unsupported `Numpad*` codes now fail closed; supported keypad mappings and unknown ordinary code with a valid key remain covered. Fixed and independently reviewed.

Parent and independent review applied code simplification, security and hardening, and performance optimization. No confirmed finding remains in this primitive.

## Verification and Limits

The initial behavior RED used an inert stub; three of five cases failed for missing conversion. Parent added the two fallback cases, reproduced both failures, and fixed them. Final parent command: `.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-command-shortcut-key.test.ts tests/launcher-command-shortcuts.test.ts tests/launcher-command-shortcut-contract.test.ts tests/user-raycast-shortcut-proof.test.ts` — **25/25**, no failures, skips, or cancellations. Independent focused result: **7/7**. Parent and independent `tsc --noEmit` and scoped whitespace checks passed.

The evidence folder preserves six unchanged receipts, two source/test pins, receipt manifest, and verification metadata. These are synthetic DOM-event and source/private checks. They do not establish actual OS registration, native keyboard-layout behavior, physical key capture, or a working Record control.

The Host recording lease and visible recorder remain in progress under `.10.4.6`. The Root pause primitive is committed separately. The supplied extended-display tool is unavailable; no app/native/browser/GUI/screenshot/installed check or fallback occurred. No build, user profile, clipboard, Keychain, account, push, worktree, AGENTS, or root Markdown change was made. A fresh build and Electron restart remain necessary for the earlier settings UI.

The full 37 groups / 131 clauses / 3 exclusions plus approved extra controls remain incomplete. The measured 735.324 ms restoration pause and the native/fidelity/provider/installed/human gates remain open. Historical compatibility-ledger pins and final authentication/publication checks are unchanged.
