# Keep Build Leases Bound to Their Original Records

October 31, 2026. Base: `31fe641a6024cbc87273d2d7b35eb173588def3f`. Beads `tockteam-qwzg.10.5.2`. This follow-up tightens the unused build-workspace foundation before any Main or build-tool integration.

Total: **1 confirmed P2 finding, fixed; 0 remaining in the reviewed patch**.

1. **P2 — A retained lease could validate a different consistent record pair.** Affected path: `src/user-raycast-build-workspaces.ts`. The old lease reread matching marker and registry records, but did not bind them to its original descriptor. Rewriting both records consistently could change the metadata it accepted. A valid relocated pair could also make its check validate a new folder while its captured `workspace` path remained an old path, including a symlink. The public paired-title-rewrite regression failed with a missing expected exception. The lease now privately retains its exact intended canonical record bytes, checks those bytes before creation publishes the lease, and requires them again on every retained check.

Every check still performs fresh namespace, descriptor, file-byte, marker, parent, and workspace identity validation. The retained bytes are an additional revocation condition, not a substitute for current filesystem reads or an authority cache. A fresh `store.read(id)` can inspect a currently consistent pair; it does not issue a build lease. This remains same-user consistency custody, with no new sandbox claim.

Parent and independent verification passed **11/11 across the two explicit private-filesystem selectors**, with zero failures, skips, or cancellations. Staged TypeScript `--noEmit --pretty false` and scoped whitespace checks passed. Parent and independent reviews applied all three references: simplification, security and hardening, and performance. Exact arguments are in `verification.json`. Parent final TAP SHA-256: `a3e6f0129c9ef8c74968bf39992c926009bb6cd747187db4d6f3074db8b1dc44`.

The two new cases cover a consistently rewritten pair and an otherwise valid relocated pair with the original lease path redirected to a private canary. The retained lease rejects both, the current pair stays unchanged, and the old-path symlink and canary remain untouched. All earlier ownership checks pass. The evidence directory contains six unchanged verification files, three source/test pins, a receipt index, and verification metadata.

Main/build-tool tracking, process liveness, recovery inventory, bounded measurement/removal, IPC, and Storage UI remain open in `.10.5`. The module is still unused by product callers. No process probe, actor, user-root scan, folder cleanup, native/app/browser/GUI/screenshot/build/installed check, or fallback occurred. The extended-display tool remains unavailable. The earlier recorder UX still requires a fresh build and Electron restart.

The full 37 groups / 131 clauses / 3 exclusions plus approved extras remain incomplete. The 735.324 ms saved-menu restoration pause and native/fidelity/provider/installed/human gates remain open. Historical compatibility-ledger pins and final authenticated native publication were not changed.
