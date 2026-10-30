# Record Shortcuts in Extension Settings

October 31, 2026. Base: `c92190698a4a5739dab712a0cc448a59c056df10`. Beads `tockteam-qwzg.10.4.6.4` and its verification child `.1`. Command rows now offer **Record Shortcut**, **Cancel Recording**, and a live status beside the existing typed editor. The result remains an unsaved draft until **Save Shortcut**.

## Behavior

The document recorder starts only through the explicit control. It captures a candidate after the Host confirms the exact request, nonce, and bounded deadline; keys received while starting cannot become a shortcut. It accepts the first valid combination, ignores repeat/composition/AltGraph/modifier-only/reserved input, and waits for every observed held key and all modifiers to be released. Capture is removed before requesting Host completion. Only a current, successful confirmation can replace the draft; saving still uses the previous binding's existing compare-and-swap contract.

Cancel, Escape, target or saved-binding changes, blur, visibility loss, pagehide, disposal, and local expiry disarm capture. A late begin reply after local cancellation is withdrawn with its returned nonce. A matching Host stop disarms before acknowledgement, even when the target has disappeared; wrong request IDs and nonces cannot end another capture. Hiding and showing the document never resumes recording automatically. Tab and Shift+Tab retain normal focus navigation, and Enter can activate the focused cancel control.

The actual extension settings wire the finite bridge into the retained editor. Other settings controls are blocked while recording, and the SDK content and toast regions become inert. Existing keyboard handlers also check recording state. Argument passwords, pending SDK Form drafts, nicknames, source review, and the mounted SDK session remain independent. Recording never saves a binding, enables a command, executes extension code, installs a global input hook, or changes the Root shortcut's saved preference.

## Review and Verification

**0 confirmed product findings and 0 remaining findings** in the final parent and independent reviews. All three review references—simplification, security and hardening, and performance—were applied. New feature REDs reproduced the missing Record control in the public editor and actual settings view before wiring it.

Parent final: **966/966 across 135 explicit CPU-only test files**, no failures, skips, or cancellations. Staged TypeScript `--noEmit --pretty false` and scoped whitespace checks passed. The exact Node arguments are in `verification.json` and `receipts/shortcut-recorder-ui-parent-final-invocation.json`. Final TAP SHA-256: `ee3f3dfe7ebddb156d677ce48f010c4dccd8e8f807c8d96875f7e7a9dac4e41c`.

Independent verification passed 11 component/lifecycle checks, four actual Main/backend composition checks, and three final media-guard checks. The DOM recording composition crosses the real restricted preload, registered IPC, actual Main expressions, selection/catalog/private persistence/store, Root controller, and command registry. It proves pause through modifier release, an unsaved candidate, separate explicit persistence, and no command-import marker. Window and native-key adapters remain fake; cached command availability is seeded, so this is not provider indexing or real OS-key evidence.

Early fixture corrections remain visible in raw receipts. The SDK password fixture now leaves its controlled field callback pending: immediately acknowledging an unchanged server value correctly resets that controlled field and did not demonstrate lost recording drafts. Focusing Record can emit an ordinary field-blur event; the test forbids SDK actions rather than forbidding every field callback. The first filesystem composition check waited a fixed number of event-loop turns after Save; it now awaits explicit save completion under a finite test deadline. Initial TypeScript diagnostics were corrected before the final passing check. None of these is counted as a product finding.

## Existing Image-Guard Assumptions

The first broad run passed 943/963, with 20 image-query failures in 11 older files. Loading the two modified renderer modules from exact Git `c9219069` bytes in memory reproduced **the same 20 failure names**: 131/151 passed in that focused baseline selection. No checkout file was reverted or replaced. The cause was the pre-existing, unused **Extension Icon** preview image being selected by whole-document tests that formerly assumed every image belonged to SDK content.

The shared test fixture captures that exact pre-existing image immediately after mounting and before opening untrusted content. It excludes only that identity while it remains in its original parent with the exact unused hidden shape, no source/source set, no additional attributes, and no load/error handler properties. All other images, scripts, frames, styles, and SVGs remain visible to the original global selector. Lookalikes, replacements, moved or visible previews, sources, attributes, and direct handler-property mutations are covered explicitly.

All original selector strings, query arguments, query counts, assertions, and resource-error checks remain. A parent AST comparison confirms that only 31 HTML-image query receivers changed across the 11 files; row/content queries and unrelated queries remain unchanged. One mechanical pass initially changed extra receivers; the parent restored those 74 unrelated changes before final verification. This repair changes verification fixtures, not product image admission or rendering.

The supporting directory contains **35 unchanged verification files**, including raw failures, the in-memory baseline loader and comparison, final invocations, and independent results; plus **20 source/test pins**, a receipt index, and verification metadata. Saved evidence was copied and verified byte-for-byte without normalization.

## Acceptance Still Open

The supplied extended-display tool remains unavailable. No app/browser/native/GUI/screenshot/physical-key/notification/installed check or fallback occurred. In particular, real macOS Command-key release delivery and native shortcut conflicts remain unverified. No account, clipboard, Keychain, user-profile, push, worktree, AGENTS, or root Markdown change occurred.

Build outputs and the installed app remain unchanged. These UX changes require a fresh build and Electron restart. The full 37 groups / 131 clauses / 3 exclusions plus approved extras remain incomplete; build-storage recovery, the 735.324 ms saved-menu restoration pause, and native/fidelity/provider/installed/human gates remain open. Historical compatibility-ledger pins and the final authenticated native publication checks were not changed.
