# Graph Handoff: Private Source Review

## Status and Scope

Source task `tockteam-nq5v.24.9` is verified in its bounded private-source scope. **Graph remains INCOMPLETE and Launcher HELD.** This work does not establish an actual timing fix, issue an operational release, or complete the four screenshots.

The latest direct user authorized resuming the private work and requested Graph completion. No new native stage, owner, definition lookup, live review slot, job, app, browser, capture or publication was started or delegated during this source review. All eight historical owners (`48389`, `8712`, `16495`, `22680`, `26398`, `40771`, `68781`, `75259`) and their original roots, receipts, slots and clocks remain consumed/frozen; none may be revived.

Private source root:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS
```

Only two candidate program files differ from their retained baseline copies:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/candidate/admit-prepared.mjs
```

SHA-256 `429194217450ca4dc14489f3d422a80d2452dceb4fd1a069577394a7cde62332`.

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/candidate/prepare-release-source.mjs
```

SHA-256 `f9203cccd8bd59b390143f104c26b62a406cf2b62bba7b1624115a3202446a44`.

Five baseline copies retain their original hashes. The three candidate artifact/session-binding/prepared-evidence dependencies are byte-identical to their originals. No consumed receipts were copied into the prototype. Test fixtures, source provenance, the hygienic test wrapper and a fixed preservation checker live in this new private root, not as new product or runtime code.

## Confirmed Source Findings

Total: **2 confirmed source issues addressed; 0 remaining material findings in the exact v2 independent review.** Neither finding explains the historical delay or establishes an actual Graph product-code defect.

1. **[P1, Fixed and Verified] Intermediate v1 Loaded the Compiler Before Verifying Its Pin.** The initial refactor used a static compiler import, moving module execution ahead of the baseline's source-pin checks. A changed compiler could execute its body before rejection. A benign synthetic marker test first passed on the baseline and failed on that v1 candidate (exit1: one pass, one failure). V2 restores awaited dynamic import after all original input, reserve and one-admission checks; its async entry is awaited by the CLI. Fresh baseline and candidate tests reject changed compiler bytes without the marker or admission artifacts. Affected path: private `candidate/admit-prepared.mjs`, dynamic import at line 35. Origin found/fixed this regression; independent reviewer `.10` confirmed the ordering issue and verified the correction. The historical v1 review manifest remains unchanged, not overwritten or accepted as final.

2. **[P2, Fixed in the Private Candidate and Verified Synthetically] Readiness Could Be Reopened After Its Checked Snapshot.** The baseline caller checked readiness full9/SHA, but its compiler separately reopened readiness for owner ID and revision. A deterministic filesystem-boundary test changed that file after the verified descriptor closed: baseline accepted a job revision matching the later unchecked contents. V2 retains this invocation's checked bytes and compares both owner ID and revision with that same snapshot. The candidate rejects the scenario without admission artifacts. Affected paths: both private candidate programs. This establishes a source consistency defect, not evidence that the historical file actually changed or that this caused the missed cutoff. Frozen originals were deliberately not repaired.

## Small Scoped Changes

- Admission data is captured once instead of reopened by the compiler; readiness is captured from the existing checked descriptor instead of reopened twice. Immutable JSON strings are invocation-local, not a cross-stage cache.
- All original full9/SHA, current-source, prepared/runtime/fixture/current-dist, actual-wrapper/sealed-input, owner/root/worker/birth/ancestry/latest-snapshot and clock/reserve checks remain. Compiler loading retains its original after-check ordering.
- Both original headroom checks still require at least 15,000ms remaining before `job.startedAt + 60,000ms`; inclusive boundary and late-final rejection are tested. Failure timestamps are diagnostics only, never new clock anchors or permission.
- All eight consumed owners are rejected. The compiler's direct CLI entry fails closed; the normal admission entry remains the caller.
- Canonical Parent reply **DATA** is returned only after the final gate and is not persisted early. It does not send or authorize a release. The genuine independent preparation approval and actual current blocking operational Parent Stage 2 release remain mandatory.
- RUN plus the bounded READY poll, conditional owned launch, then NEXT direct same-ID status, all original freshness/reserve/cleanup gates and no-publication constraints remain unchanged. No new runner, waiter, batch, framework, dependency, SDK/guard/agent-loop change or prospective approval was added.

## Critical Path: Facts Versus Unknowns

Existing recorded job start `1792062392170` gives original handoff boundary `1792062452170`, and latest admission retaining 15 seconds `1792062437170`. The original first assertion rejected actual receipt03. Its exact failure timestamp and the delaying hop are unknown; this does not prove the full 60 seconds expired.

Before that first cutoff are the child's preparation-result/supervisor contact, operational Parent decision/command, current input/artifact checks, and actual preparation evidence/native-identity/clock admission. Costs were not measured. Time before Node entry (model/transport/startup) and time within Parent checks remain hypotheses, not attributed causes.

The first cutoff precedes poll generation, output writes, Stage 2 reply copying, RUN and Playwright. Those later operations cannot explain this recorded first rejection. Canonical reply data reduces manual reconstruction, not demonstrated first-cutoff latency. Existing Parent analysis was relayed without new probes.

## Fresh Verification

Before execution, Origin verified the exact v2 manifest SHA and all ten full9/SHA input pins. Independent reviewer `.10` verified those pins before and after its checks, the five baseline hashes, three unchanged dependencies, and canonical/private directories.

Final source-review manifest:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/source-review-input-v2.json
```

SHA-256 `13ccf24c3b7e0a0e0886c417a278b2fab0fd68e2e86af504052f0d00275aa13a`. The older manifest SHA `a9bb8459012cae5f774be04dc4286aec0d136b7ff6674b2417b7ec308adb1af9` is historical only.

Origin and reviewer independently ran this exact command, each exit0, **42 passed / 0 failed / 0 cancelled / 0 skipped**:

```bash
/bin/bash -p /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/run-node.sh --test /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/tests/handoff.test.mjs
```

Coverage includes baseline/candidate success, checked-readiness mutation, both timing boundaries, distinct diagnostic intervals, final-gate failure without canonical wording, eight consumed owners, changed source pins/check-before-load, wrong readiness leaf/direct entry, canonical data, and fifteen malformed/evidence/native-identity rejection scenarios. Real CLI processes, isolated synthetic files and boundary-only clock/filesystem injections are used; no actual native owner/job/app is created. Each disposable test fixture is removed, and child processes are bounded and waited for.

Origin and reviewer independently ran this preservation command, exit0:

```bash
/bin/bash -p /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/run-node.sh /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source.noindex-me93xS/verify-preservation.mjs
```

Results: **79 source comparisons, 2,896 protected plus two Git metadata full9 tuples, 692 inventory entries, 2,912 exact Git paths, HEAD `41bee1024197498ee72003fc43717959c2c72b22`, empty unchanged index**. This report is one explicit new owning-path addition, not a changed baseline; final Origin check uses the same checker with `--with-final-report` and expects exactly 2,913 paths.

Every config-consuming Node call uses the pinned hygienic wrapper and original inert Perl check first. Its output explicitly does not attest atomic later loading. Both reviewers applied all three review references: simplification, security/hardening and performance/operability. `.10` returned **CORRECT only in this bounded SOURCE scope**, seq191; it performed no source/repository/report edits.

## Remaining Gates and Limits

The actual missed-time cause and real workflow latency/continuation remain unverified. Synthetic durations are not performance evidence. The prototype is not wired into a fresh runnable profile: old wrappers/manifests intentionally retain old pins and must not be edited, pointed at changed bytes, or reused as new approval. Any future phase needs genuinely new source/caller integration and current admission, a separately explicit operational release, fresh ownership and all unchanged limits. No original window may be renewed.

Four required fresh dark/no-skin Graph screenshots, actual interactions/persistence/error checks, exact 1512 × 949 CSS / 3024 × 1898 output geometry, runtime-error evidence, current route/client/source custody, full owned app-tree cleanup, protected census and transactional allowlisted publication remain outstanding. No screenshot substitute is offered. Human visual acceptance is separate and pending.

Historical recorded cleanup supports only the observed owned job tree, not global/broker closure or final recorder health. Loaded images, atomic later configuration, final recorder health and historical whole-host closure remain unverified. No builds, installs, staging, commits, pushes, unrelated UI/generated/Raycast changes, foreground control or publication occurred in this source work.
