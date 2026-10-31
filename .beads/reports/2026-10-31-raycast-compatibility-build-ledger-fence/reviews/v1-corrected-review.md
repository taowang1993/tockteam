# Current Compatibility Build Prelaunch Review

## Disposition

**Hold before launch. One confirmed P2 issue remains:** the driver does not bind the compatibility ledger itself or verify its declared source hashes. The parent has been notified and is preparing a separate v2 tool set with regression evidence. Do not use these prepared v1 scripts for a build.

This was a static, read-only review. I did not run the reconstruction, driver, supervisor, build, process census, or tests; did not create an owner; and did not inspect current `dist` or `.stage` contents. No phase has been authorized by this review.

## Pinned Inputs

| Input | SHA-256 |
| --- | --- |
| `current-compatibility-build-driver.mjs` | `c219e9acabce82d3a7afba5131ede350e84bc6d7af2b47052d9ecef6a20efc02` |
| `current-compatibility-build-supervisor.mjs` | `5732c2a2c956516ba5e4ea4ac42239b7ef477d10c322d9b22aedcfd829bd4649` |
| `current-compatibility-build-process-custody.mjs` | `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41` |
| `current-compatibility-build-reconstruct-baseline.mjs` | `8b80d4a9d7542e3a4d73fa7a382998aca77ed336a5ed32390526ec3594b2da18` |
| `current-compatibility-build-preparation.json` | `4e75a8f9dca0803f0cfdaa1a9cc7c13747cc6950d6e5a1f7cbf2ae7d5910f129` |
| Reconstructed compressed baseline | `487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df` |
| Baseline reconstruction receipt | `cd2a989ff583c6a3e2a86f27da38d40424beb9fcfc556624054527656ffb37b9` |
| Baseline reconstruction stdout | `68d57df750450acbcb1254d3db029e23faaa4bb75584e9e4cde2370c31a81c3d` |
| Root preparation check | `7dcc38b2286155c9a2b1170ad677588937e67047a004d6d3fe600dee68dec31f` |

The prepared scripts were compared to the pinned ownership-build originals. The driver has exactly seven declared path/hash/head substitutions; the supervisor has exactly two import/path substitutions; the reconstruction script has exactly nine path, count, and snapshot substitutions. The custody helper is byte-identical to its pinned original. The saved preparation receipt reports exact forward reconstruction and reverse round-trip for each modified script, and the direct diffs showed only those substitutions.

## Baseline and Tool Boundary

The saved reconstruction receipt pins the source snapshot to `f71f447db6f397723c7f97917be4acb942a5b53f`, raw JSON to 82,923,790 bytes and SHA-256 `8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943`, and reports 3,109 inputs, 225 `dist` entries, and 292,383 stage entries. The related proof records 207 `dist` files and 17 observed actors. It records identical before/after hashes for the archived ownership inventory, shared-stage archive, and staged Node. The reconstruction script rebuilds the raw snapshot from pinned saved inventory/stage archives and checks the proof/count/hash pins; it does not read the live `dist` or stage tree.

The driver’s `before` phase compares the complete current `dist` and `.stage` trees against that reconstructed baseline before the build. All phases call the common `checks(owner)`: it requires the owner HEAD, a clean Git worktree and index, Darwin, Node `v24.20.0` at the pinned staged path/hash, expected DSH source/runtime markers, and TypeScript `6.0.3`. It captures sorted source inputs, full trees, and Node identity; `build` compares them with `before`, imports `scripts/build.mjs` once behind an exclusive admission receipt, then checks source inputs and `.stage` again. `after` compares output against `build.json`, and `.stage` and Node against `before.json`.

The supervisor uses a fresh detached child handle, pins its census identity before granting descendant signal authority, signals only fresh ancestry-verified descendants while the retained root is live, and stops the root through `ChildProcess.kill`. After root close it performs bounded natural-exit polling without numeric signals. It uses bounded metadata-only process snapshots, an identity-checked private temporary root, failure-preserving cleanup, and terminal inspection. Its imported `superviseMainDisplayCapture` is generic lifecycle code; the supervisor passes the child close promise as `capture` and does not call the proof module’s guarded `main()` or Electron boot function. The build entry point itself imports local esbuild/Tailwind build tooling and TypeScript for output generation; this is build-time code, not a launched Electron or extension runtime. No GUI, native addon validation, account/provider interaction, or app launch is established here.

The earlier concern about a signal callback running between handler registration and `spawn` is resolved by static event-loop reasoning: the code from registration through spawn and close-listener attachment is synchronous. Node signal callbacks cannot interleave in that synchronous turn. The first awaited delay occurs after spawn when polling for the child’s census row; the retained handle and supervisor cleanup cover signals delivered after the event loop yields. No artificial synchronous callback test is appropriate for this path.

## Confirmed Finding

1. **[P2] The ledger is not frozen or checked against its declared hashes.** In `current-compatibility-build-driver.mjs:90-118`, `sourceInputs()` reads `ledgerPath`, uses each `sourcePins[].path` to extend the path set, and hashes the resulting files for the phase snapshot. It neither records the ledger file’s own bytes/hash in `inputs` nor compares those files to the ledger’s declared hashes. A persistent tracked ledger edit would be caught by the clean Git/HEAD checks, but the ledger bytes and declared hashes are not directly bound into the phase snapshot. A content-only change preserving the path list, or stale/mismatched declared hashes, therefore passes the source-input comparisons. This breaks the requested ledger/source-map freeze and leaves the build snapshot untied to the intended current ledger. The parent is preparing a v2 fix and focused regression coverage; review that version before any build.

The future ledger path is also a stated prerequisite and has not yet been published. This note does not treat its absence as an authorization question or imply the v2 fix is complete.

## Review References and Limits

Applied all three review references: code simplification, security and hardening, and performance optimization. The bounded work stayed within exact script substitutions and saved receipts; no unrelated redesign or performance claim was made. Prior staged Node syntax checks are recorded in the preparation receipt, but were not rerun in this review. Live baseline equality, owner creation, process cleanup under actual execution, and build success remain unverified.
