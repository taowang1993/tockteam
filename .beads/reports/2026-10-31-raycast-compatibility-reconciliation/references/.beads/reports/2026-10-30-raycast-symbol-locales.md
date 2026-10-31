# Complete the Current Symbol Locale Filter

The optional catalog now filters 23 terminal language suffixes and keeps its
existing RTL-segment filter. The added suffixes are `bn`, `gu`, `kn`, `ml`, `mni`,
`mr`, `or`, `pa`, `sat`, `si`, `ta`, `te`, `el`, `ru`, `km` and `my`. Generic
`.tv`, `.app` and `.up` names, and a nonterminal `ar` segment, remain available.
The fixed public system metadata reader, bounds, search, pages and known-mark
restrictions are unchanged.

Total confirmed source findings: **1**, fixed.

1. **P2 — The first locale filter retained additional language renderings.**
   Path: `src/launcher-symbol-catalog.ts`. A read-only audit of the actual Mac
   metadata found additional character/text/number families. The public
   regression first failed for `character.book.closed.bn`, which the old
   catalog accepted. It now rejects all 16 added suffix families while keeping
   the generic controls. Before changing the existing language patterns to
   terminal suffix checks, the audit confirmed zero nonterminal occurrences
   of the existing language codes in this Mac's 8,302 ordered names. This is a
   filter correction for the current metadata, not a fixed future OS name list.

Parent final focused verification passed **14/14**, with no failures, skips or
cancellations. Fresh TypeScript and source whitespace checks exited 0. Parent
and independent reviews applied all three references: simplification, security
and performance. Final independent review found zero remaining findings and
freshly passed nine catalog tests. Reviewed source SHA-256:
`6fcec13cdcae3b35e9d5c95c5595220d71212056041267f60e592685011392b6`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-symbol-catalog.test.ts tests/launcher-mac-symbol-catalog.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

The parent's fresh fixed-reader metadata-only check returns **6,430 selectable
names**, 32 categories, a 32-item page and six **coffee** matches, with the
restricted/Arabic examples absent and frozen results. The previous 6,754 result
in the `ae87b398` catalog report is preserved as the earlier filter checkpoint;
its raw receipt and sources were not overwritten. Current output and final
test log are `2026-10-30-raycast-symbol-locales-host.json` and
`2026-10-30-raycast-symbol-locales.tap`, beside this report. The check uses the
same saved metadata-only script in `2026-10-30-raycast-symbol-catalog-host.mjs`.
No artwork or AppKit module is loaded by that script; its scope flags describe
the program, not a global native-module or process census.

This closes the finite correction `tockteam-qwzg.10.3.2.1.1`. Symbol pixels and
native job cleanup, inherited artwork, the picker, product build/package and
actual guarded Desktop/installed/visual acceptance remain open. The required
extended-display tool is unavailable. No GUI/native fallback, user-data change,
stage refresh, worktree or push was used. The last product CPU build remains
nickname-only `d229959e`; the 735.324 ms pause and whole 37-group / 131-clause /
three-exclusion goal remain incomplete.
