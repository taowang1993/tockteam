# Horizontal Form Choice Keys

Closed Form dropdowns now use Left/Right to step choices. TagPicker Left moves from the empty query to the last selected tag; Left/Right traverse tags in their selected order, and Right after the last tag returns to the query. The existing owned field-change lane handles dropdown edits; moving tag focus does not send a value/search edit. [Proof](2026-10-29-raycast-form-horizontal-keys/proof.json) retains source pins, exact logs, current fixture, capture and complete process cleanup.

Total confirmed findings: **1**, fixed.

1. **P2 — Horizontal Form choice keys were missing.** The pinned Tinycast reference explicitly specifies these keys. In `src/launcher-user-raycast-fields.ts`, the custom controls previously left them to the text input. The new scoped handler preserves open query editing, modifiers/IME, disabled/pending and retired controls. Two public DOM checks failed before the fix and all23 choice checks pass afterward;126 affected checks,6 proof-tool checks and TypeScript no-emit pass. The exact affected command is recorded in the receipt logs and Beads.

The owned app-scoped Electron run verifies both dropdown directions, ordered chip focus and return to the query through the real offline child/Manager/renderer. Built-in dark/no skin is explicit even with opposite system appearance. The allowlisted3024×1898 PNG records1512×949 CSS pixels at2× and focus on Remove Blue. Parent visually inspected it. All10 observed actors stopped, with4726 protected files unchanged, no browser errors/requests or native effect calls, and no new SecurityAgent. No global input or user data was used.

![Keyboard Focus on a Selected Tag](2026-10-29-raycast-form-horizontal-keys/form-horizontal-keys-dark.png)

The provisional795-file root run was stopped after this source gap was found; its942 observed actors stopped and4522 tracked files/205 outputs/5 selected staged files stayed unchanged. It is not a passing root result. The new final barrier remains to run. This source change requires a rebuild and Electron restart; the installed app is unchanged. Native accessibility/physical-keyboard/full Desktop/installed/human acceptance and the full goal remain open. No push occurred.
