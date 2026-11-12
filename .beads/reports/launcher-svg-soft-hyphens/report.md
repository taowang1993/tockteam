# SVG Text With Soft Hyphens

Source: a604b6ab000bc4bc0d8ad303dac5d6a47b7c959a. Issue: tockteam-qwzg.8.14.13.6.10.31.

An admitted SVG containing U+00AD previously lost its optional artwork because text layout rejected the entire subtree. It now retains the literal soft hyphen through whitespace handling, logical position slots, anchoring and CoreText shaping. The character contributes no ink. The existing source-envelope and glyph-ownership checks keep adjacent styled text and color emoji with their correct owners.

The change removes the blanket rejection and extends the existing invisible-control predicate at four ownership checks. It reuses the current text renderer, budgets and font path.

The [SVG2 text algorithm](https://www.w3.org/TR/SVG2/text.html#TextLayoutAlgorithm) conditions non-addressability on a character being discarded; invisibility alone does not establish discarding. [CSS hyphenation](https://www.w3.org/TR/css-text-3/#hyphenation) and [Unicode soft-hyphen guidance](https://www.unicode.org/reports/tr14/#SoftHyphen) provide the line-breaking context. Our fixed Chromium reference retains the invisible character's logical slots. Its 32 frames and 22 comparisons establish positioning, anchors, styled spans, adjacent direction controls and two-space width. Native cases use equivalent controls within the existing admitted model.

Six focused tests passed with zero skips: 312 synthetic/model data cases and 217 native render/reference cases. The native set contains 202 SVG cases, 11 direct baseline references and four direct color-glyph references. All 192 prior native observations, including pixels and ownership, equal their pre-change observations exactly. The new cases exercise no-ink text, x positions, end anchors, style ownership, whitespace and emoji. The genuine RED recorded six synthetic SHY failures and the native Host rejection before either product header changed.

Full nonincremental TypeScript noEmit passed. The complete production bridge compiled for arm64 and x86_64 with macOS 12 minimum deployment target: 1,448,448 bytes, SHA-256 934052097fa8e6e7c7c598576c8f3d691bb8d35dca9b6d7b7aaebb5434024742. It was never loaded. Only arm64 executed the native fixture. All observed verification groups retired, private runtime roots were removed, and protected repository snapshots remained equal.

Root and independent source review applied all three required references. Confirmed introduced findings: **0**. Initial runner preflight failed on two tracked Git submodule directories before tests launched; its exact-directory handling was corrected. The first full type check caught two optional Node UID calls in fixture cleanup; the final type and native checks passed after that correction. Original failures remain recorded in verification.json.

The eight relative dx/dy browser frames remain outside the admitted model. The browser's fi/fSHYi pixel difference is not asserted for native fonts; literal input preservation is covered separately. The private signed app still contains native source606f8ebb and needs a later batched refresh to include this fix. Broader text/SVG, native/signed/installed, provider, human and full-goal acceptance remain open.

Exact browser observations and RED/GREEN native TAP are archived beside this report as gzip files. Commands, terminal receipts, source pins, model-admission results and archive hashes are in [verification.json](verification.json).
