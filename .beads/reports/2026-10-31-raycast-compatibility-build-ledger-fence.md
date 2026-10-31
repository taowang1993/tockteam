# Compatibility Build Ledger Fence

This is a private CPU-proof helper correction. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. No product build, process census, build owner, app/native/browser run, installed update or user-profile change was performed by this slice.

Confirmed findings: **one P2, fixed**.

1. **P2 — The prepared build driver did not bind the ledger bytes or declared source hashes.** Its `sourceInputs()` enumerated ledger paths and measured files without including the ledger itself or comparing measurements with declared hashes. Persistent tracked edits are caught by clean Git/HEAD checks; those checks do not directly establish this missing ledger/source binding. A pure extraction of the actual helper produced six genuine failures before implementation, including unchanged snapshots across a ledger-only byte change.

The separate v2 driver pins the ledger as a regular file before parsing, checks the exact parsed bytes against that pin, includes the ledger in measured inputs and checks it again after collection. Every declared source hash must be lowercase 64-character hexadecimal, refer to a regular file and match its measured SHA-256. The driver otherwise differs only by its two required helper-path substitutions; the supervisor has one path substitution, and process custody remains byte-identical. The original prepared tools and RED evidence remain unchanged.

The final exact command passed **8/8**, zero failures/skips/cancellations:

`env -u CURRENT_COMPATIBILITY_CAPTURE_RED -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-reporter=tap /Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-ledger-fence.test.mjs`

The test extracts only the actual `sourceInputs()` function through the TypeScript AST and evaluates it in a VM with strict fake filesystem/Git-list adapters and pure hashing/path helpers. It does not import the driver module or run an OS command from the adapters. Cases cover ledger inclusion, ledger-only changes, wrong/malformed declared hashes, source/ledger symlink or directory rejection, and mutation between pinning, parsing and collection. No fake PID is queried or signaled. Parent independently ran the eight checks and compared 13 selected file rows before/after, including staged Node, TypeScript and private helper/test bytes; every row matched. Both helper syntax checks passed.

A first shell logging wrapper captured eight passing tests, then failed because it assigned zsh's read-only `status` variable. The preparation record retains that distinction; the direct rerun and Parent's final run exited 0. No product failure is inferred from that wrapper.

Parent and the independent reviewer applied all three review references: simplification, security/hardening and performance. Final independent static findings: zero; it read saved results and did not claim to run tests or inspect live build trees. The earlier signal-interleaving concern was withdrawn: the pre-spawn sequence is synchronous, so a Node signal callback cannot interleave within that turn. The earlier pre-owner script intentionally referenced a preserved v1 inventory template and was valid; the new v2 variant explicitly binds the actual v2 driver's hash. These resolved concerns are not confirmed bugs.

V2 driver SHA-256: `1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c`. Supervisor: `dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc`. Unchanged custody: `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41`. V2 pre-owner check: `22b2bd446fcd78a68bdd1a5e89c83c4b923a145672b29bbf7a323f473dd03f78`.

The fresh ledger is published separately. The v2 pre-owner check remains unexecuted at this checkpoint; it will compare all 225 generated entries, all 292,383 stage entries and pinned Node against the saved f71 baseline before any new owner is created. Only then may the separately owned before/build/after sequence run. Existing runtime approvals remain exact, and all current build/native/visual/installed/full-goal acceptance remains false in this finite report.
