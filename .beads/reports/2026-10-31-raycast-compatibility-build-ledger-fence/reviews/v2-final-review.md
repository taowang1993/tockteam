# Current Compatibility Build V2 Prelaunch Review

## Result

**Static findings: 0.** The v2 ledger fence addresses the single confirmed v1 finding: it binds the ledger file into the input snapshot and checks each declared source hash against the measured regular file. The exact source diff is limited to the two driver path substitutions and `sourceInputs()` fence, plus one supervisor driver-path substitution. The process-custody helper is unchanged.

This is a source and saved-evidence review only. I did not run the v2 test, driver, supervisor, pre-owner check, build, process census, or any live `dist`/`.stage` scan, and did not create an owner. Root’s test gate, ledger publication, and actual pre-owner check remain pending; this note is not launch authorization.

## Pins

| Artifact | SHA-256 |
| --- | --- |
| V2 driver | `1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c` |
| V2 supervisor | `dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc` |
| Process custody | `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41` |
| Ledger-fence preparation receipt | `64b2c0949448e90095876599efd18c16685ab4237349a6e359435c3353302d12` |
| Pure AST/VM test | `7d1cc0a0198d613eb33794a59d2955f21c8452a0e58acae4b2b05e9a989ac9a3` |
| V2 pre-owner check | `22b2bd446fcd78a68bdd1a5e89c83c4b923a145672b29bbf7a323f473dd03f78` |
| Pre-owner check source template | `e779f9497824bbc6e852d626e9c497312362157f76bb7570d42f0bacdf05fe7d` |
| Baseline archive | `487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df` |

The v2 pre-owner check is a separate copy bound to the v2 driver path and SHA. Its only changes from the reviewed v1 pre-owner template are the receipt filename, driver filename, and driver SHA. It verifies that its copied `pinFile` and `tree` function bodies match the exact v2 driver. It performs fixed Git reads, checks the pinned baseline and staged Node, and compares full `dist` and `.stage` trees before writing one exclusive receipt under `work/`. Its code contains no process census, signal, owner creation, or build call. I did not run it.

## V2 Ledger Fence

The driver now computes the fixed repository-relative ledger path, applies the existing strict `pinFile` to the ledger before parsing, hashes the parsed bytes against that initial pin, includes the ledger path in the sorted `sourceInputs()` array, then rechecks the measured ledger row against the initial hash. It requires every ledger source pin to carry lowercase 64-character hexadecimal SHA-256, resolve to a regular file, and match the measured file hash. `checks(owner)` and input comparisons still run at phase boundaries, so changes to the ledger or pinned source between `before`, `build`, and `after` fail the build admission/comparison.

The code remains narrow: the archive and raw f71 baseline pins are unchanged; before-build full `dist`/`.stage` comparisons remain intact; the build phase remains exclusive and checks source and stage after import; custody is byte-identical; and the supervisor only points to the v2 driver. No new process, PID, GUI, app, native, network, or extension-runtime authority was added.

The saved preparation data records a genuine pre-patch RED with six assertions failing. Its snapshot receipt shows that changing only ledger JSON bytes left the original 21-row snapshots equal and omitted the ledger row. The final test uses TypeScript AST extraction to evaluate only the actual `sourceInputs()` function inside a VM with fake filesystem, path, hash, and fixed Git-list adapters. The fixtures cover ledger-row inclusion, ledger-only byte changes, valid/malformed source pin hashes, source pin symlink/directory rejection, ledger symlink/directory rejection, and mutations between pin/parse/input measurement. The fakes do not call OS process APIs or query/signal PIDs. The preparation receipt reports 8/8 GREEN; I inspected the source and saved logs but did not rerun them.

## Remaining Gates

The current compatibility ledger still must be published and clean before Root runs the v2 pre-owner check. Root’s stated 8-case pure test gate also remains to be run. After those pass, the pre-owner check can establish the full baseline comparison before a fresh owner is created. A successful pre-owner check would prove only the prior `dist`/stage snapshot match; it would not establish the future build result or semantic/native/UI acceptance.

Applied all three review references: code simplification, security and hardening, and performance optimization. The v1 note’s clean-Git sentence was corrected to say persistent tracked edits are caught by clean Git/HEAD while ledger bytes and declared hashes were not directly bound; the corrected note is `current-compatibility-build-prelaunch-review.md` SHA-256 `3abeaf2b82de88244e62c8c95fc9479ad93408a7f65528c4bfd164331bf11dc2`.
