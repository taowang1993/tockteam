# Optional Mac Symbol Catalog

The icon-picker catalog now has an independent suggested set and an optional
reader for this Mac's public CoreGlyphs metadata. It reads symbol order,
categories, search terms and restricted-name records, filters restricted marks
and localized variants, and returns immutable pages of at most 32 symbols.
Nonblank searches reach the whole catalog regardless of the current category.
Missing, malformed or empty system metadata retains suggestions; known
restrictions still apply when a parsed catalog has no selectable entries.

The reader accepts no user or renderer path. It resolves the fixed system
bundle inside `/System/Library/`, requires four fixed regular, unlinked metadata
members of at most 1 MiB each, and invokes `/usr/bin/plutil` with literal arguments,
no shell, a one-second timeout and a 2 MiB output cap per parser. It awaits all
four parser settlements before fallback or cancellation returns. The pure
parser bounds entries, category tags, terms and total examined text, rejects
accessors/hostile inputs without evaluating data getters, and generates display
labels from bounded symbol/category names. No Apple artwork or Tinycast code is
copied into the repository. The suggested names and common-word aliases were
independently selected.

Total confirmed source findings: **3**, fixed.

1. **P2 — Repeated valid system category tags discarded the full catalog.**
   Path: `src/launcher-symbol-catalog.ts`. The first metadata-only check returned
   the suggested set despite readable system files. This Mac's `camera.filters`
   entry repeats `editing`. A public regression with that exact small metadata
   shape failed (`suggested` instead of `system`). Category tags now deduplicate
   after validation, preserving bounds, and the unchanged regression passes.
2. **P2 — Empty or wholly filtered system data offered no symbols.** Path:
   `src/launcher-symbol-catalog.ts`. The public empty/all-restricted cases failed
   before the correction. They now use the suggested set while retaining any
   known restricted names, and both cases pass.
3. **P2 — Dense catalog validation repeated linear membership checks.** Path:
   `src/launcher-symbol-catalog.ts`. Parent review found an unnecessary
   `keys.includes(index)` for every array slot, making the ordered-name check
   quadratic at the 16,384-entry bound. Exact own-key count plus per-slot data
   descriptors already establish density; removing the repeated membership
   lookup preserves sparse/accessor rejection. Search text and category labels
   also precompute once per catalog. Focused regressions pass; no performance
   benchmark or quantified speedup is claimed.

Final parent focused verification passed **13/13**, no failures, skips or
cancellations. A fresh TypeScript check and source whitespace check exited 0.
Tests cover suggested aliases, system filtering, duplicated tags, whole-catalog
text search, ordered/category pages, immutable results, malformed/bounded data,
fixed query errors, unavailable readers and cancellation. Loader tests use the
Host-only injected reader seam; they do not prove OS-child cleanup themselves.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-symbol-catalog.test.ts tests/launcher-mac-symbol-catalog.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

The separate actual metadata-only check used the fixed reader on this Mac. After
the fix it returned **6,754 selectable symbols**, 32 categories, a 32-item page
and six results for **coffee**, including `cup.and.saucer`. `iphone` and
`character.ar` were absent; returned objects were frozen. Counts describe this
machine's current catalog, not a fixed requirement across macOS versions. The
initial fallback receipt is preserved separately from the final success. The
saved script imports only this reader/catalog and Node utilities; it neither
loads the AppKit addon nor launches an app. The JSON's scope flags describe this
program, not a systemwide native-module or process census.

Raw records beside this report:

- `2026-10-30-raycast-symbol-catalog.tap`: final 13-test output.
- `2026-10-30-raycast-symbol-catalog-host.mjs`: exact metadata-only check.
- `2026-10-30-raycast-symbol-catalog-host-initial.json`: retained initial fallback.
- `2026-10-30-raycast-symbol-catalog-host.json`: final current-source check.

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining
findings and freshly passed 13 focused tests. Reviewed catalog SHA-256:
`63107b4da1abda375b48cd824a312fc2301827d193b1e33ea59d3cce2973220b`.
Reviewed reader SHA-256:
`da2f9f0ff73c9338c5172b9fc355bfb502db8c22ded22d4f1ca350fa1be80a5c`.
Final host result SHA-256:
`6e651449994341c2070dad2b59bd1169a94462af3876cc612aeb0d4278ea9352`.

This is finite helper slice `tockteam-qwzg.10.3.2.1`. It is not yet connected to
the icon editor. Native symbol-to-PNG rendering, original-artwork/override
inheritance and the picker remain open, as do product build and actual guarded
Desktop/native/installed/visual checks. The required extended-display tool remains
unavailable. No GUI/native fallback, package, stage refresh, user-data change,
third-party dependency, worktree or push was used. The last CPU build still
covers nickname-only `d229959e`. The 735.324 ms restoration pause and the whole
37-group / 131-clause / three-exclusion goal remain incomplete.
