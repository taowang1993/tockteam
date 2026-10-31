# Migrated Command Factory Runtime Checks

The seven previously deferred first-party command-factory selectors passed **107/107 checks**, with zero failures, skips or cancellations, at source `540df0e845bce870a440154a21b3689e6083ef47`. No repository source changed in this batch.

The raw TAP contains 95 top-level tests and twelve nested Form cases. Its 143 fixture teardown rows contain 145 completed command-root retirement checks. Each comes after the fixture closes its manager and asserts actual close plus group-retirement proof for the captured child object. Recorded numbers were read as log data only; no retired identifier was queried or signaled.

| Gate | Result |
| --- | --- |
| Exact selected Node tests | 107/107; 34,565.091292 ms |
| Retirement checks | 145 command-root receipts across 143 fixture rows; no empty group rows |
| Source and tool freeze | All 3,116 rows match before/after, including bytes, hash, mode, device/inode, UID, canonical path and modification/change times |
| CPU input baseline | All 3,109 recorded inputs match the previous CPU checkpoint, except the separately reviewed two-line Markdown-table fixture update |
| Additional frozen inputs | Three preflight/freezer files and four selected compiled outputs; Node was already included in the CPU input list |
| Preflight and final review | Zero launch blockers and zero final blockers; all three review references |

The exact selectors are Detail API, Detail limits, Detail links, Form presentation, Markdown links, Markdown images and navigation. The execution record supplies the exact invocation and exit-0 tool return; the TAP file itself does not record its command line. The run used staged Node and `--test-concurrency=4`.

The fixtures use synthetic first-party commands, private install/cache roots, JSDOM or fake Host adapters. Browser/clipboard/native requests are rejected or handled only by local callbacks. The admitted remote-image case installs an offline fetch mock through Node `--import` before the runtime captures its fetch adapter. No third-party extension command, account, app or native module was executed.

Two preparation failures stopped before any test launch: Node was already present in the baseline input list, and five known TypeScript dependency paths traverse their installed package alias. The final check deduplicates only an identical expected hash and binds those five aliases to their exact TypeScript 6.0.3 canonical paths and original checksums. All other source paths remain canonical. Original failed logs and scripts are preserved; these were preparation errors, not product findings or a RED regression claim.

Private-root removal ran in successful fixture teardown. Ten roots have explicit removal log lines; this is not a separate exhaustive filesystem-absence check. The input freeze covers the recorded list, pinned Node and four compiled outputs; the full staged tree and installed dependency tree were not reinspected or sealed. No wider actor census is claimed. The previous TypeScript pass remains at the unchanged source checkpoint; it was not repeated for this execution-only batch.

This closes only `.10.5.12.2.1.4`. All ten migrated factory selector paths now have runtime evidence across their separate action, table and remaining-factory runs; those are separate checkpoint-specific receipts. Broader legacy cleanup assertions and semantic compatibility reconciliation remain open. The full **37 groups / 131 clauses / exactly three exclusions, plus approved launcher controls** remain incomplete, including native/GUI/fidelity, providers/accounts, installed/release/human acceptance and the **735.324 ms** saved-menu restoration pause.
