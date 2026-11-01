# Guarded Harness IPC Launch Review 01

## Decision

**Bounded GO:** run the positive profile once, using the exact frozen sources, staged Node command, and clean environment described below. Run the resource-refusal profile only after the positive terminal result and its cleanup review pass, and after a fresh pre-negative check confirms the accepted positive root is intact and the negative root is absent. Any failure or uncertainty stops the sequence; do not retry either selector.

This authorizes only the two small public-harness characterization cases. It does not authorize a broader comparison launch, full-size fixture, real resource or benchmark-clock sampling, native addon loading, performance measurement, or completion of .3.9 or the full goal.

## Reviewed Inputs

The exact files reviewed were:

- Tiny factory: `saved-menu-comparison-guarded-tiny-harness.mjs`, 22,185 bytes, SHA-256 `38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60`.
- Guarded adapter: `saved-menu-comparison-guarded-harness.mjs`, 9,265 bytes, SHA-256 `a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df`.
- Child: `saved-menu-comparison-guarded-harness-ipc-child.mjs`, 14,739 bytes, SHA-256 `d0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2`.
- Parent actor: `saved-menu-comparison-guarded-harness-ipc-fixture.mjs`, 15,979 bytes, SHA-256 `2a685855c34aa0b851b0c94cd2a78eee2f355e75b840f8244b564a0957befa27`.
- Positive test: `saved-menu-comparison-guarded-harness-ipc.test.mjs`, 8,030 bytes, SHA-256 `9f951f01c8c41c91643997d8773c698eff10628a0867a023cb4cc2162538d229`.
- Resource-refusal test: `saved-menu-comparison-guarded-harness-ipc-resource-refusal.test.mjs`, 7,579 bytes, SHA-256 `df922f4d756014f5743641bbf32f46d3d27542121d4965b4e74ee947b4b4b39b`.
- Contract: `saved-menu-comparison-guarded-harness-ipc-01-contract.md`, 7,483 bytes, SHA-256 `f427b5bc8f1e1ce1afbe6d5c2ca1d920d8017575cc4a6f6f4e29c2487e9ecd8f`.
- Freezer: `freeze-saved-menu-comparison-guarded-harness-ipc-02-proof.mjs`, 19,946 bytes, SHA-256 `1bde43a6f1cefeaa567225cc0819f3fadf2692ccac49ad783db1f886331453c3`.
- Caller preflight data: `saved-menu-comparison-guarded-harness-ipc-02-caller-preflight.txt`, 25,473 bytes, SHA-256 `09a027adb014bbc68bfc8f4fb8c50d5f2052f9666b37ea45649a032f9e1fa01b`; its original terminal-zero native result is saved separately as `saved-menu-comparison-guarded-harness-ipc-02-caller-preflight-result.json`, SHA-256 `df9d122e4ce23a0009b84c052506c5ae4fe8a181c7866711cd58a3526e5417f3`.
- Postflight template: `saved-menu-comparison-guarded-harness-ipc-01-postflight-template.txt`, 17,272 bytes, SHA-256 `3d316172d44775a7f3958eba18a28a3dad45783d763f03c386590b325d8712ac`.

I read the exact sources and templates as data; I did not invoke them. The caller preflight is a saved preparation result from before this review note existed. The freezer must freshly pin this note and all live inputs before creating either proof root. The freezer profile checks the selected root is absent; before the second profile, also independently verify the already accepted positive root remains intact. The two roots were absent at the recorded preflight.

The freezer binds 44 source inputs, including the selected test, both tests, this review, the contract, the current source review, itself, and the postflight template. Each root should contain 44 copied sources plus `frozen.json`, `SHA256SUMS`, and `EXTERNAL-SHA256SUMS`, followed by four preserved original tool returns: 51 files total. The local checksum manifest has 45 entries; the external manifest has 178 entries, for 223 checks in combination. The freezer hashes and verifies the external custody helper before importing it, checks the fixed source and package inventories and module-format records, creates only a fresh private root, writes exclusive mode-0600 copies, and rechecks inputs and repository state afterward.

## Lifecycle and Failure Review

The child validates the exact Node version, ABI, V8 version, clean `execArgv`, environment, and IPC channel. Its message handler requires own-data packets with the captured child/parent/channel identity. `runComparisonWorkerEvidence` awaits parity, emits each `before-case` request before invoking its case, sends the canonical row with `after-case`, and sends `finished` only after nine cases. In refusal mode, the synthetic free-memory reading is lowered after parity; the first `before-case` request is acknowledged, then the existing resource guard refuses before case work. The child reports the original refusal and uses the correlated interrupted control. The native addon, host resource reader, observation clock, and hash worker remain simulated.

The parent registers its quiescence check before spawning the child, creates a fresh 0700 temporary directory, spawns one owned child without a shell, captures its actual handle and identity, and tracks a bounded set of child and stream listeners. Progress writes use the existing callback-style IPC parent port. The test writer captures the known fixture receipt and rereads each saved checkpoint, including full file identity, before allowing the parent to ACK it. Parent cleanup waits for actual child close, release/stop callbacks, the parent drain, delivery observers, and removal of exactly its registered listeners. It removes the temporary directory only after those conditions and an empty-directory/identity check. The outer fixture helper separately requires actor quiescence, a drained/restored mutation witness, zero descriptors/handles/pending operations, and a matching prior complete receipt before removal. Unconfirmed state is preserved.

The positive test requires 19 durable checkpoint/ACK callbacks, three parity restores, nine rotating cases, 12 restores total, and 108 simulated controller closes. It checks the canonical rows, empty runtime-call counters, parent drain, source and fixture receipt invariants, and unchanged control counters during cleanup. The refusal test requires one acknowledged `before-case`, no case completion or `finished` request, child exit 7 with no signal, one failed resource record at the existing 512 MiB floor, original error identity within the child, and the same cleanup and callback retirement gates. Both tests leave all seven assessment controls false and return an unevaluated assessment.

## Preconditions and Exact Scope

Run the positive profile first, once, in `saved-menu-comparison-guarded-harness-ipc-positive-01.noindex`. The exact invocation shape is:

```sh
cd /Users/taowang/projects/tockteam
REVIEW_SHA='<SHA-256 of this review note>'
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 TOCKTEAM_PROGRESS_FREEZER_SHA256=1bde43a6f1cefeaa567225cc0819f3fadf2692ccac49ad783db1f886331453c3 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-comparison-guarded-harness-ipc-02-proof.mjs saved-menu-comparison-guarded-harness-ipc-positive-01.noindex d0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2 9f951f01c8c41c91643997d8773c698eff10628a0867a023cb4cc2162538d229 "$REVIEW_SHA"
cd /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-positive-01.noindex
/usr/bin/shasum -a 256 -c SHA256SUMS EXTERNAL-SHA256SUMS
cd /Users/taowang/projects/tockteam
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-positive-01.noindex/saved-menu-comparison-guarded-harness-ipc.test.mjs
```

For the resource-refusal profile, use this command shape only after the positive result and postflight are accepted and a fresh pre-negative check confirms that the positive root is intact and the refusal root is absent:

```sh
cd /Users/taowang/projects/tockteam
REVIEW_SHA='<SHA-256 of this review note>'
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 TOCKTEAM_PROGRESS_FREEZER_SHA256=1bde43a6f1cefeaa567225cc0819f3fadf2692ccac49ad783db1f886331453c3 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-comparison-guarded-harness-ipc-02-proof.mjs saved-menu-comparison-guarded-harness-ipc-resource-refusal-01.noindex d0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2 df922f4d756014f5743641bbf32f46d3d27542121d4965b4e74ee947b4b4b39b "$REVIEW_SHA"
cd /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-01.noindex
/usr/bin/shasum -a 256 -c SHA256SUMS EXTERNAL-SHA256SUMS
cd /Users/taowang/projects/tockteam
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-01.noindex/saved-menu-comparison-guarded-harness-ipc-resource-refusal.test.mjs
```

Invoke only the selected test. Use staged Node 24.20.0, `--test --test-concurrency=4`, and `env -i` retaining `HOME` with `PATH=/usr/bin:/bin`, `LANG=C`, `LC_ALL=C`, and `NODE_DISABLE_COMPILE_CACHE=1`; no Node options, preloads, install, or network access. The child fallback, parent close, and test limits are 20, 25, and 45 seconds. Preserve all four actual native return objects. Accept the positive only if the test exits zero and the read-only postflight confirms its source identities, actual child close, callback/drain/listener retirement, fixture and temporary-directory absence, and exact checkpoint assertions.

Only after that review may the resource-refusal profile run once in its own fresh root. Require a new pre-negative source/root check and the same frozen-source/checksum discipline. The test runner itself must exit zero because the refusal assertions passed; the expected child exit is 7. If the positive run, postflight, or new pre-negative check fails or is uncertain, stop.

## Findings and Limits

**New source or launcher findings: 0. Product findings: 0.** The prior source review identified one open verification P2: the tiny factory's forwarding of real public-harness callbacks and cleanup after an in-work resource refusal had not yet been exercised. These two runs are the bounded verification gate for that item; this launch review alone does not close it.

The earlier actual attempt `7c0b14` was a fixture-setup failure: Node's ESM loader passed a file URL to the witness's strict string-path read guard before the public source loaded. It was not a product behavior RED or evidence of a successful harness integration. The separately tested readonly-URL helper used controlled ports, so that test alone did not prove the actual loader path. After the correction, the earlier .3.7 unguarded public pair succeeded: positive `f672be` and owner-refusal `467c1e`, committed at `3e580d6a`. This authorization applies only to the new guarded-tiny composition and refusal cases; it does not replace or recast those accepted .3.7 results. Do not replay prior profiles or retry automatically.

This review does not establish general package runtime closure or origin authentication. It does not prove real host resource availability, benchmark-clock behavior, native-addon execution, performance gain, or full-size fixture behavior. The public module integration is limited to the nine-button fixture and these two profiles. All three review references were applied: code simplification, security and hardening, and performance optimization.
