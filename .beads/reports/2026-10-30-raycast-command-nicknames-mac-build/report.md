# Command Nickname macOS Build

The reviewed nickname implementation at `d229959ee2227cfeeefdb4339a98127fc86bb307`
passed one CPU build through `scripts/build.mjs` with staged Node 24.20.0. All
three monitored phases passed and finished cleanup. This checkpoint builds the
source; it does not prove Desktop appearance, installed behavior or full
compatibility acceptance.

The fresh preflight matched all 223 compiled entries (205 files) and all 292,383
staged-runtime entries against the pinned previous build. The completed build
kept 2,504 source inputs, the full stage tree and Node unchanged. Fourteen output
files changed, no outputs were removed. Exact output hashes are in
`nicknames-build-summary.json`. Build admission was exclusive and single-use.
The dependency trees were not sealed; this is not a reproducibility claim.

Node SHA-256:
`9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.
Driver SHA-256:
`1270793e039f4b1f63c65da54eeac6340be931c2b07f3c7e5ae82f9af9f91d69`.
Supervisor SHA-256:
`7818fc9cfa7826dd3e93c72530ad4d4ebb7d5cbe8e150c94bc283a6e52a5062e`.

## Verification and Cleanup

The before/build/after phases observed 2/16/1 process identities respectively.
Every terminal receipt reports exit 0, preserved HOME, completed owned-process
and temporary-directory cleanup, no remaining owned actors or unowned marker
matches, no monitor failures, and a passed final process inspection. Monitoring
covered teardown and temporary cleanup. The first build root's failed preflight
is preserved separately with its executed sources and cleanup result.

The final source selection before this build passed 152/152 tests, TypeScript
and whitespace checks. Raw source-test evidence remains in
`../2026-10-30-raycast-command-nicknames-removal.tap`. The fresh static bundled
artifact-admission suite passed 4/4 after the build. The latter was a direct
parent test run without an archived TAP log; its fixture child was stopped by
the test. No extension command was executed.

Two bundled compatibility helpers were rebuilt because they share the runtime
setting manifest. Comparing pinned old/new bytes established that each child
changed only to add `searchEngine.commandAliases` and increase the runtime-key
count from 103 to 104. Metadata changed only its child and metadata hashes.
Third-party source-artifact, projection and resolution identities were unchanged.
The real public identity/admission functions admitted all three bundled artifacts
without importing extension modules. The comparison and static results are saved
alongside this report. This does not renew execution approval for changed child
digests. The first read-only diff wrapper exited 1 on ordinary diff differences;
the corrected analyzer accepted diff status 1 and checked both helpers.

Total confirmed build-driver findings: **1**, fixed.

1. **P2 — Preflight assumed a nonexistent root package-manager field.** Path:
   `nicknames-build-driver.mjs`. The first before phase refused before writing
   an inventory or executing a product build. The actual package-manager pin
   belongs to `dsh-source.json`. Removing only the unsupported root assertion
   retained the DSH/package-manager/integrity/runtime checks. The failed root,
   its executed driver and original error are retained under
   `initial-failed-preflight`; a fresh root passed all phases after independent
   review. Parent and independent reviews applied simplification, security and
   performance references, with zero remaining confirmed findings.

## Durable Evidence

`proof.json` pins every artifact in this directory. `inventories.json.gz` stores
both new inventories with their identical stage arrays referenced from the
previous committed full archive:
`.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz`,
SHA-256 `ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4`.
The original before/after bytes were reconstructed and hash-checked before and
after exclusive publication. The verifier rechecks all artifact pins and rebuilds
both exact raw snapshots in memory:

```sh
.stage/node-runtime/bin/node .beads/reports/2026-10-30-raycast-command-nicknames-mac-build/verify-nicknames-build-archive.mjs /Users/taowang/projects/tockteam
```

The report directory was prepared privately and published with macOS exclusive
directory rename. No existing evidence or failed receipt was replaced.

## Open Acceptance

No app was launched, staged, packaged or installed. The supplied extended-display
tool is absent from this chat, so actual guarded Desktop, screenshot and installed
checks remain unverified. The user's installed app was not changed.

This is the finite build slice `tockteam-qwzg.10.1.4`; nickname acceptance remains
open under `.10.1`. The approved visibility/order, icon, custom-shortcut and build
storage controls also remain open. The last complete whole-scope ledger is the
previous menu-snapshot ledger, whose historical source pins were not refreshed
by this incremental report. All 37 groups, 131 clauses and three exclusions
remain in scope, with full completion and requirement-audit flags false. The
735.324 ms menu-restoration pause, outer Desktop integration and remaining
native/fidelity/provider/installed/release/human gates are still open.
