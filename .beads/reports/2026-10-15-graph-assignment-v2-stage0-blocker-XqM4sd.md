# Graph Assignment: Terminal Stage 0 Blocker

Graph remains **INCOMPLETE**. Beads `tockteam-nq5v.24.10` is **BLOCKED**; Launcher remains **HELD**. No candidates were produced or published. Confirmed product findings: **0**; this verification failure does not establish a Graph product bug or a source-level cause.

## Actual Failure

The sole authorized fresh dispatch was public async run `5e5c6ed9-03ee-4e5f-8d39-14d85631aba8`, with initial authority limited to Stage 0. The normal public background failure and subsequent public run status reported exactly:

```text
guarded_bash failed (exit 1): Graph evidence recording failed: Call Admission or Session Binding Failed
```

The cause remains **unknown**: the aggregate message does not distinguish call admission from session binding. No source investigation, replay, repair, retry, replacement owner, additional GET, new slot, clock renewal, inspection, or app launch followed.

Public run status reported `State: failed`, `Process terminal: observed`, start `2026-10-15T15:00:51.925Z`, and update `2026-10-15T15:00:59.560Z`. These are normal public status observations, not a reconstructed SDK tool-event wrapper.

## What Ran and What Remained Unreleased

- Exact current preclock revalidation passed: 320 FD/full-nine-field/SHA comparisons over 108 distinct pinned files; all 92 source pins matched. The existing normal GET count stayed **1**. The designated independent reviewer confirmed present capacity only, not approval or a latency lease.
- The original intent was written once at `1792076431023`, with immutable deadline `1792077631023`. The exact pinned cold invocation SHA was `dcf0ff7ac533f75ad05738061cce82a1d2c44b2834d38aa7a0f83b7ca896f307`.
- The native run failed on its first `guarded_bash` step. Bodyless normally loaded hook metadata recorded owner PID **89661**; it is not a successful owner-readiness/native-contract admission.
- No successful Stage 0 admission exists. `owner-readiness.json` and the entire `tool-evidence/` directory, including `failed.json`, are absent. There is **no persisted raw native failure receipt to hash or full-nine-field-pin**. None was manufactured or repaired; the exact failure above comes from the original public notification/status.
- No genuine prepare-review request, 90-second window, independent verdict, Stage 1/2 release, sealed prepare, RUN, or Graph app stage was created or authorized. The attempt directory still contains only `source/`; the new review slot still contains only its original manifest. These absence observations do not substitute for missing native receipts or prove global closure.
- The two reviewed handoff programs were not exercised on actual prepared receipts. No timing-fix or Graph success claim follows from source checks.

## Bodyless Metadata and Pinned Parent Evidence

All full-nine-field tuples below use `dev, ino, uid, gid, mode, nlink, size, mtimeNs, ctimeNs`. These are actual file pins, **not native tool-result wrappers**.

Normally loaded session-manager binding:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/session-binding.json
```

SHA-256 `235133267c8d5404633c156ac7c5cdda88a21e9fef7ea5ced3081d8bfc6a2282`; tuple `16777234,374608464,501,20,33152,1,625,1792076459554620586,1792076459554620586`. It records owner `89661`, session ID `01a14014-90df-74f1-aa4c-85f5d03c6138`, and bodyless session-file custody. No session body was read.

Normally loaded timeout observation:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/supervisor-timeout.json
```

SHA-256 `5f964738623b51c89eece68924a3d96ea7210c421fbc495fe6673b77551e5d76`; tuple `16777234,374608445,501,20,33152,1,62,1792076452058580606,1792076452058580606`. Recorded `effectiveAskTimeoutMs: 600000` is only an observation, not a lifetime, reply-time, or stage-release guarantee.

Parent terminal census and truthful copies of public status/stop observations:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/terminal-census.json
```

SHA-256 `6d6039d1a13ef36b5f148001c560cbf35dfe82a543b5f3a0eedbe23f4d13ea45`; tuple `16777234,374608574,501,20,33152,1,38206,1792076693087906377,1792076693087906377`.

Current preclock admission:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/preclock-dispatch-admission.json
```

SHA-256 `d51bdc8abaae528dabe4c7b1583fe63ed6ae2be115348a3976ed7e7a9900dd6e`; tuple `16777234,374608358,501,20,33152,1,6729,1792076389231483338,1792076389231483338`.

Original intent:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/native-dispatch-intent.json
```

SHA-256 `7630bf4f053792e36222d4412a90882b1267a7b6f668319294d848c8c7a6ded8`; tuple `16777234,374608396,501,20,33152,1,1389,1792076431023642398,1792076431023642398`.

Parent copy of the normal public dispatch acknowledgment:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/native-dispatch.json
```

SHA-256 `84b29c0d61b49c705af950a91e4bfc0a4715b86f24bc3045f375712f74b5a347`; tuple `16777234,374608498,501,20,33152,1,986,1792076483052586053,1792076483052586053`. It retains the earlier intent start, not a renewed acknowledgment-time clock.

## Cleanup Observations and Limits

The normal public managed-run status observed process termination. A normal public stop for this same owned run returned:

```text
No running or queued async run was found for '5e5c6ed9-03ee-4e5f-8d39-14d85631aba8'.
```

No job/app ID was admitted or available, so no job/app stop was invented and no other owner was used. No raw PID, process-group, host, broker, socket, or session/log-body probe occurred. Native process termination alone does **not** establish full owner-tree, whole-host/broker closure, final recorder health, loaded images, or atomic later OpenSSL consumption. Those remain **unverified**.

One unsupported normal management `action: result` query returned `Unknown action` without an operational effect; the permitted normal `action: status` subsequently supplied the terminal observations. This was not a dispatch retry or a source investigation.

## Preservation and Final State

The terminal census passed 179 FD/full-nine-field/SHA comparisons; all 92 source pins, 2,896 protected file tuples, two Git metadata tuples, and 692 inventory entries remained unchanged. The existing 2,913 Git paths and HEAD `41bee1024197498ee72003fc43717959c2c72b22` matched, and the index remained empty. The census includes the complete observed Git status, including externally owned dirty/UI/generated/Raycast paths, which were not modified. This one newly authorized report is the only permitted repository path addition; its exact added-path census is checked separately without replacing the original baseline.

All Node verification used the admitted hygienic wrapper and inert precheck first. No build, install, product/global/guard change, staging, commit, push, screenshot/Gallery change, or publication occurred. The source-review metadata-bootstrap method deviation remains disclosed; it was not retroactively attested and is not an explanation of this failure.

The old eight owners `48389/8712/16495/22680/26398/40771/68781/75259`, all their roots/receipts/clocks, and now owner `89661`, run `5e5c6ed9-03ee-4e5f-8d39-14d85631aba8`, XqM4sd/btHHCS/bfQRPP, 92 source pins, original intent and clocks remain **consumed/frozen**. No review window began, but the slot is not reusable. No retry, fallback, replacement owner, new slot, or renewal is authorized. Graph is **INCOMPLETE**, `.24.10` is **BLOCKED**, Launcher is **HELD**, and publication remains **WITHHELD**.
