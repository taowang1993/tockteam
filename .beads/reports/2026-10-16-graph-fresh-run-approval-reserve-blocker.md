# Fresh Graph Verification: Approval Reserve Expired

## Status

**Graph verification remains incomplete. Launcher and Raycast remain held.** The fresh run passed Stage 0, but the required approval reserve expired before the Graph app could open. No Graph job, app, CDP capture session, four screenshots, or publication was released.

Root accepts responsibility for the approval delay. This is not evidence of a Graph product bug or a macOS policy failure.

## Confirmed Findings

Total: **1 confirmed verification-procedure finding; 0 confirmed Graph product bugs.**

1. **[P1] Root Missed the Original Approval Reserve.**
   - **Impact:** The only authorized fresh run had to stop before opening the Graph app. The four required views remain unverified.
   - **Affected path:** Root's inline evidence-collection procedure and the current run's timed approval hand-off; not the frozen product or operational Stage 0 checker.
   - **Evidence:** The original start was `1792126924367` (05:02:04.367 UTC), with deadline `1792128124367` (05:22:04.367 UTC). The unchanged 840,000 ms minimum remaining reserve made `1792127284367` (05:08:04.367 UTC) the latest eligible request time. No request was opened before that limit; Root's subsequent fresh reserve assertion failed.
   - **Cause and verification status:** The operational Parent's frozen Stage 0 admission succeeded once. Root's additional collector completed its Stage 0 assertions and packet/config FD checks, then incorrectly treated `handoff-preparation.input`, a structured descriptor, as a file pin. It threw `ERR_INVALID_ARG_TYPE`. A subsequent diagnostic reached the expired reserve. No clock, request, or attempt was renewed, backdated, or retried. A faster, tested hand-off remains unverified and requires new authority before another run.

## What Passed

- The approved shared policy-parser repair passed 39/39 independent focused source checks. Its unrelated preexisting edits were preserved; only the owned patch, tests, and README were checkpointed in the global assets repository at `8e0833b`.
- The fresh current setup passed 32/32 independently executed source checks, with actual exit status captured before parsing output.
- Independent static review confirmed zero current source findings. The frozen source bundle, 123 admission inputs, eight source copies, 28 SDK source leaves, and 377 alias-prefix observations were checked within the declared source/data scope.
- One genuine public intended-role lookup matched the private profile, all five tools, three ordered extensions, complete prompt, and eight cached SDK-selection fields. This was preserved as a **public-visible transcription**, not raw SDK ToolResult bytes. `loadedSdkBytesVerified` remained `false`.
- The one normal fresh assignment genuinely reached Stage 0. Its automatically recorded SDK results established the new session binding, current provider revision, configuration checks, and successful external-display inspection.
- The no-window inspection receipt reported its owned processes `31637`, `31639`, and `31640` stopped, with `remaining: []`. That receipt is not whole-host or historical cleanup proof.

## Actual Fresh Run

- **Run:** `9c73de60-6017-4401-8bbe-3ae918e0c42e`
- **Actual owner:** `31596`
- **Actual SessionManager ID:** `01a14316-ff90-7218-8acc-b6786e54c6df`
- **Display:** `94`, external; canonical capture geometry would have used the existing CSS emulation, not a main-screen fallback.
- **Loaded provider revision reported by the genuine owner:** `system.cjs` SHA `3201f4080e710688dc7ece18b26a79ae93d7034dd0299537e16a6d5963bcfe17`.
- **Operational Stage 0 admission:** actual exit 0, once; SHA `cdfc3a2ababab2bced50542a41d20cfcdacadbfb7bac0f7083efb75050e161e0`.
- **Prepared source/data hand-off:** SHA `a019468918dd9783f47bc20837c217a2ccdaf616452fa743397355050dae4124`. Its sealed candidate was never submitted to `guarded_job.prepare`.
- **Actual live review:** never opened. No final prepare verdict was created.
- **Graph job/app/screenshots:** never started or created.

Current run records are under:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-current-source.noindex-01a13ddf-v3
```

Independent static/source records are under:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-current-review.noindex-rObo4i
```

## Stop and Cleanup

Root ordered an immediate stop to new work once the reserve failed. The operational Parent confirmed exactly one normal supervisor STOP reply to the actual blocking request `e8fd53aa-4571-4a48-8440-f45642e44e50`. No later stage was granted.

Genuine native completion was delivered. One normal owned status query for this run reported **COMPLETE**, **PROCESS TERMINAL OBSERVED**, and zero active async capacity. It reported Luna with **MEDIUM** thinking, a managed start at 05:02:22.817 UTC, and update at 05:09:44.995 UTC. The earlier conservative intent and its original deadline were not changed. No second stop was sent to an already terminal run.

The Parent's final protected-census check returned exit 0 for all 2,915 original tuples, 30 source hashes, nine historical exclusions, 79 unchanged external pins, and the approved current shared-tool revision. Product HEAD remained `dcc37850e1a576f06ecfaceabb8bbb5e43570a8d`; the index was empty.

The additional final private check verified all 134 source leaves through canonical held-FD/full-nine-field/SHA/EOF checks, then **stopped with actual exit 1** on alias-prefix directory metadata drift. It did not complete the 377-prefix aggregate, final SPEC/static/GET checks, or filesystem absence checks for new requests/screenshots. Those final aggregate checks are **unverified**, not passed. The Parent did not create a terminal report after the failure; this owning report records the limitation.

The reported directory tuple retained device `16777234`, inode `1106838`, UID `501`, GID `20`, mode `16832`, link count `32`, and size `1024`. Expected mtime/ctime were `1792116688084201318`; observed mtime/ctime were `1792126942867359961`. The assertion did not emit its path. Cause and ownership were not established. No investigation, modification, retry, or rebaseline was performed. This is an unresolved preservation concern, not a confirmed Graph/OS bug or another counted product finding.

This establishes the reported managed terminal state and the inspector receipt's observed owned cleanup. It does **not** establish unobserved owner/broker/whole-host closure, final recorder health, or a completed Graph run.

The current run, owner, roots, receipts, slots, and original clock must remain consumed and frozen after cleanup. Any separately authorized future attempt must exclude owner `31596` in addition to the original nine exclusions, without rewriting the original census or historical records.

## Evidence Limits and Retained Deviations

- Root's first collector exited 1 after the trailing descriptor/file-pin error. Its completed assertions are not an exit-zero claim for the entire collector.
- The follow-up diagnostic used plain hash reads of three already checked files, not strict held-FD/full-nine-field validation. It is **not** source admission or provenance proof; its later reserve assertion also exited 1.
- Earlier collector and metadata-bootstrap deviations remain preserved. This report does not retrospectively certify them.
- Source tests and cached SDK-selection metadata do not prove loaded SDK bytes, OS sandbox viability, an actual Graph UI, final observer health, atomic later configuration consumption, or historical owner/broker/whole-host closure.
- The approved current product checkpoint is `dcc37850e1a576f06ecfaceabb8bbb5e43570a8d`, created by the earlier authorized `.24.12` save before the current census. Historical Raycast HEAD `41bee102` is not asserted equal.
- No user notes/settings or gallery edits were authorized or performed by the recorded verification actions, and no screenshots were published. The protected original census passed. The unattributed directory-metadata change above prevents any broader blanket preservation claim. No product-source staging, commit, push, installation, or root build was performed in this attempt.

## Remaining Work

A separately authorized fresh attempt is necessary. First correct and test the approval scheduling/collection path without weakening any existing safety checks or budgets; then obtain four genuine dark/no-skin 1512 × 949 CSS / 3024 × 1898 pixel screenshots and full owned cleanup evidence. No new attempt or implementation is authorized by this report.
