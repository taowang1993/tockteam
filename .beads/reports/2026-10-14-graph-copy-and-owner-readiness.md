# Graph Copy and Owner Readiness

## Result

**The isolated Graph runtime and source copy are prepared. Desktop acceptance and screenshots remain blocked before Electron launch.** The single new managed owner's metadata check stopped normally. No `guarded_job`, display inspection, Electron app, browser, screenshot or publication followed it. This is not a Graph PASS.

No source build was performed. The earlier build-manifest `--check` was a data-only drift check, not compilation attestation. Historical C/21, its roots, receipts and consumed clocks, the user-owned PID 48389, existing screenshots/Gallery, and the completed `.23` startup evidence remain untouched. Nothing was staged, committed or pushed. Other dirty product/Raycast files were not edited by this work.

Beads: `tockteam-nq5v.24` remains unfinished.

## Prepared Copy

Private run root:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-desktop-24-runtime.noindex-gyAusK
```

- Runtime closure: the complete DSH runtime plus the exact Node executable, excluding package-manager shortcut aliases. DSH inventory: 227,293 regular files, 2,409,978,108 bytes and 18,798 contained directory aliases. Node copy: a singleton, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.
- Fresh source admission: 692 entries, 671 files, 88,742,251 bytes and 485 explicitly named two/three-link originals. Parent independently checked the saved inventory pins and all nine current identity fields before copying.
- One actual preparation passed: 671 named source files snapshotted through pinned FD reads, unchanged-original SHA rechecks and stock copy witnesses; 18,798 aliases rebased; current owned package overlays restored; final strict DSH inventory and Workbench/NoteRuntime byte witnesses passed. The existing preparation/proof helpers were imported from byte-equal private source copies, not altered.
- Preserved receipts: `runtime-copy-result.json`, `desktop-copy-result.json`, `parent-source-admission.json`, `queries-prepared.json` and the original `prepared.json` under the root above. No preparation retry was made after the subsequent source-only cap fix.

New repository files owned by this work:

```text
/Users/taowang/projects/tockteam/scripts/tocktutor-graph-runtime-copy.mjs
/Users/taowang/projects/tockteam/scripts/tocktutor-graph-prepare-copy.mjs
/Users/taowang/projects/tockteam/tests/tocktutor-graph-runtime-copy.test.ts
/Users/taowang/projects/tockteam/tests/tocktutor-graph-prepare-copy.test.ts
```

## Confirmed Copy-Helper Findings

**Total confirmed copy-helper findings: 2, both fixed and regression-tested.** Source-only peer review confirmed no remaining findings in these fixes; peer review is not native/runtime acceptance.

1. **P2 — Overlapping source and destination roots could mutate source directories.** Impact: a caller-supplied private root inside or containing the source could reach preparation writes before rejection. Affected paths: `scripts/tocktutor-graph-runtime-copy.mjs` and `scripts/tocktutor-graph-prepare-copy.mjs`. **Fixed:** reject equal/containing roots before inventory, source byte reads, mkdir or copying. Regression checks assert no source/destination directory creation on rejection. No corruption of the actual private preparation is asserted.
2. **P2 — Snapshot reads accepted larger leaves than the unchanged stock byte witness.** Impact: a valid admitted 40 MiB leaf was fully copied before the stock 32 MiB witness rejected it, leaving a partial private snapshot. Affected path: `scripts/tocktutor-graph-prepare-copy.mjs`. **Fixed:** prevalidate each admitted identity size against 32 MiB before mkdir, and align both FD read/recheck caps with the unchanged stock witness. The actual 671-input preparation had already passed those witnesses, so that exact input set is not demonstrated to be affected. The fresh 40 MiB fixture first reproduced the unwanted directory creation, then passed after the fix.

## Focused Verification

Before each Node command, the hygienic inert Perl check was run against the retained original OpenSSL configuration. Its digest matched `33251bd9a351ff125255b070a1e25c29f47856e8932c8996e43668e1301ff8a6`. This is an observation before launch, **not** proof of atomic later consumption.

Exact cap regression command after the inert gate:

```bash
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test \
  --test-name-pattern='above the stock witness cap' \
  tests/tocktutor-graph-prepare-copy.test.ts
```

RED: the stock byte cap threw, but `privateRoot/source` existed (`true !== false`). After the fix, the full focused command passed **26 tests, zero failed, zero skipped**:

```bash
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test \
  tests/tocktutor-graph-prepare-copy.test.ts \
  tests/tocktutor-graph-runtime-copy.test.ts \
  tests/tocktutor-capture-artifact.test.ts
```

Earlier retained Graph-query/handoff checks also passed, including the explicitly located pinned-Playwright failure path. None launched a browser or established real Graph behavior. Final physical-Node `--check` passed for both new `.mjs` helpers; `git diff --no-index --check -- /dev/null PATH` checked all four new code files and this report without whitespace errors (ordinary `git diff --check` alone would omit these untracked files).

## Current Readiness Blocker and Evidence Limits

Parent approved one separate Stage 0 cold managed run, scoped only to current source-contract/session metadata followed conditionally by one public no-window display inspection. No native job/app grant or preparation packet was supplied. The complete launch receipt returned new managed ID:

```text
3c2c13d2-3945-45b8-a978-5a5b222c60b0
```

It used the normally loaded private five-tool delegate, fresh project context, Luna Medium, no worktree/output, a fixed original 600,000 ms deadline and an explicitly owned session directory. That original run completed; no resume/revival/retry occurred.

Owner/configuration root:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-desktop-owner-24.noindex-gKo44v
```

Preserved Stage 0 source/task pins:

- `owner-readiness.mjs`: `0c53158652f6a05dcce809499bed2ecf64b3f82e226b6dc481e7ce0f3d4b3a65`
- `readiness-task.txt`: `b41b8203218b1069020bf37fc3357fa5948fb11b4cb2a2426fbc7e4d317c3c6e`

**Complete original public completion notification:**

```text
Stage 0 blocked: the source-contract/session-metadata check failed because the assigned `own-sessions` directory contained zero admissible session files (expected exactly one). The startup checker passed its inert configuration check, but owner readiness did not pass. Per the gate, I did not retry or inspect the display. No job, app, or capture was started. Historical escaped host/broker closure remains unverified.
```

The managed completion reported this nested source-managed session location:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-desktop-owner-24.noindex-gKo44v/own-sessions/cf3d7820-6b87-40a9-a45b-e83e28b3903e/run-0/session.jsonl
```

The run-specific metadata reader assumed a direct `timestamp_UUID.jsonl` leaf. That assumption is incompatible with the reported managed location. The unchanged handoff also requires a real, canonical live-session path ending in its actual UUID. **Do not adopt the reported managed artifact as that live session without documented proof, infer the session ID from a directory UUID, rename/mirror/link it to fabricate acceptance, or weaken the frozen handoff.** The appropriate documented public live-session metadata path remains unresolved.

The original underlying `guarded_bash` tool-return strings and owner PID were not supplied by the completion notification. Its prose is preserved as a notification, not repaired into a native/source-readiness receipt. No session/log body was read and no transcript/status fallback was used. No supervisor request was issued, so no reply or future execution authority exists.

Managed completion, absence of an app grant, or an ownership ACK does not establish full managed-host/broker descendant closure. Historical escaped descendants, actual owner binary/mapped-image identity and atomic configuration consumption remain unverified.

## Acceptance Still Pending

The earlier built-in Light invalid-filter contrast observation (`4.497629938189608:1`) and unclassified final-query timeout remain unresolved. They are not declared fixed or reclassified as current-run product bugs here.

Before any fresh execution: review the documented actual live-session metadata/handoff, preserve this failed Stage 0 record and budget, and obtain a separate current check grant. No old owner may be reused or controlled implicitly. After all source/native/display gates pass, use only the public `extended_display` launcher and owned cleanup, connect-only proof, exact `1512 × 949 @2` geometry and built-in dark/no-skin canonical baseline. Only a complete Graph acceptance and cleanup may authorize transactional publication of:

- `graph-path-query.png`
- `graph-color-groups.png`
- `linked-graph-color-groups.png`
- `graph-query-error.png`

No screenshot has been taken in this `.24` work, no Gallery entry updated, and no human visual acceptance obtained. The Raycast work remains separate.
