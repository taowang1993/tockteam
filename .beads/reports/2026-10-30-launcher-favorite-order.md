# Visible Favorite Ordering

The empty-query Pinned prefix now offers **Move Favorite Up** and **Move Favorite
Down** where a visible neighbor exists. The macOS shortcuts are
**Alt+Cmd+ArrowUp** and **Alt+Cmd+ArrowDown**. Menu and keyboard dispatch use the
existing owner-bound opaque actions; no command, extension or native effect is
added. A successful move keeps selection on the moved result ID.

Moving swaps two positions in the complete saved favorite array. Hidden and
unavailable entries retain their own slots. Only displayed favorites can be
neighbors, including when the result limit truncates the prefix. Typed searches
offer no move actions. Persistence completes before memory changes; a rejected
write preserves the current order and allows a fresh retry. Old move handles
retire on new searches, settings replacement, rescan, invalidation, successful
mutations and close. Core mutations remain serialized through the existing queue.

Total confirmed source findings: **1**, fixed.

1. **P2 — A saved-order replacement could leave a prior move valid.** Path:
   `src/launcher-core-search.ts`. The public regression accepted an old move
   after replacing the favorite order, reversing that new order. Presentation
   setting changes now retire old search/action state without aborting provider
   scans. The unchanged regression rejects the old move and preserves the new
   saved order. Parent and independent review applied simplification, security
   and performance references; final independent review found zero remaining
   confirmed issues at source SHA-256
   `6bac262f6ef28243bbd28667e35e500c089f80a8bd511c18dd1741429730766d`.

The first public RED failed because **Move Favorite Up** was missing. After the
first implementation, the second RED failed with a missing stale-move rejection.
Both passed after their respective changes. The focused core ordering selection
passed 11/11. A separate inert JSDOM integration bundles the actual launcher
renderer and uses the real core and action store: menu/shortcut invoke the exact
published action, selection follows the moved item, an extra modifier cannot move
it, the query stays empty and no default-command effect runs. It passed 1/1.
Parent caught and corrected the new test's missing callback types and brittle
dependency path before final verification; the existing JSDOM anchor resolves.

Parent final combined verification passed **86/86**, no failures, skips or
cancellations. Raw TAP output is `2026-10-30-launcher-favorite-order.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-command-alias-search.test.ts tests/launcher-actions.test.ts tests/launcher-renderer-invocation.test.ts tests/launcher-renderer-contract.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

This is source slice `tockteam-qwzg.10.2.1`. The new ordering source has not yet
received a product build. Actual guarded Desktop and installed acceptance remain
unverified because the required extended-display tool is absent. No GUI,
native/third-party command, app installation, stage refresh, package, push or
worktree was used. A direct Node/JSDOM run does not supply a global process census.

Visibility/unhide management remains under `.10.2`; icons, custom command
shortcuts and recoverable build storage remain open under `.10`. The original
37 groups, 131 clauses and three exclusions remain mandatory and incomplete,
alongside the 735.324 ms menu-restoration pause and remaining native/provider/
fidelity/installed/release/human gates. The nickname CPU-build checkpoint at
`d229959e` remains distinct from this newer source slice.
