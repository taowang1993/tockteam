# Graph Fresh-Owner Exclusion Fix

## Status

Source fix verified; final Desktop verification and the four required screenshots remain incomplete. No fresh native child, native clock, job, app, browser, screenshot, or publication was started in this resumption. No staging, commit, push, global refresh, alternate executor, or operation on a historical PID was performed.

The latest direct user request was **“Please complete it.”** Work resumed source-first. All earlier roots, receipts, consumed clocks, frozen helpers, and unrelated changes were preserved. Instead of modifying the frozen Ndi3KI candidate, this resumption created disjoint new source and data roots:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-complete-source.noindex-Bw98sL
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-complete-desktop.noindex-R0oa3E
```

## Confirmed Findings

**Total: 1 confirmed finding, fixed in the new candidate; 0 remaining material findings in the independent eight-file source-review scope.**

1. **P2 — The candidate omitted consumed owner `26398` from its early rejection policy.** Impact: a previously consumed owner could pass the metadata gate before INSPECT despite the requirement for a genuinely fresh owner. Affected paths: the run-specific `prepare-profile.mjs`, generated `owner-readiness.mjs`, `prepare-handoff-source.mjs`, `.pi/settings.json`, and `.pi/agents/delegate.md`. Fix: the new candidate consistently uses `[48389, 8712, 16495, 22680, 26398]` in the actual early policy, handoff rejection, and preservation prompt. Existing roots were read-only templates, never edited or adopted. Verification: the real metadata checker, supplied with the selected candidate's actual JSON policy and disposable synthetic files, reproduced exactly one failure for `26398` against the old candidate, then passed all six cases against the new candidate. Independent Graph Startup Check .10 source review, seq158, confirmed the complete wiring and reported zero remaining material findings in its exact eight-file scope. No runtime or kernel attestation is inferred.

## Verification

All configuration-consuming Node commands used the physical Node executable below after environment hygiene and the pinned inert Perl prelaunch check. That check explicitly does not establish atomic later configuration consumption.

```text
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node
```

- Synthetic policy RED: **5 passed, 1 failed**, solely the expected missing rejection of `26398`; the failure was `Missing expected exception`, not fixture setup.
- Synthetic policy GREEN: **6 passed, 0 failed, 0 skipped**. Each historical PID is only a number in synthetic metadata; no process is inspected or controlled. A fresh synthetic case remains accepted, and rejected cases publish no readiness file.
- Existing focused checks: **115 passed, 0 failed, 0 skipped** across owner readiness, prepared evidence, session binding, and full-phase tool evidence.
- Focused owning strict no-emit check: passed for owner-readiness, prepared-evidence, and tool-evidence tests, using the established TypeScript 6 invocation with `--ignoreConfig --allowJs --checkJs false --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes`. This does not claim static checking of JavaScript.
- Syntax: eight new candidate JavaScript wiring files and the admission shell passed.
- Data-only copy returned complete normally: **671 source files, 88,742,255 source bytes**, with the prior Graph source/main/client/fixture values matched, fresh resources and fixture, and no app launch.
- Parent source/custody admission verified **39 inputs**, the retained **692-entry** source inventory, and **2,896 protected repository paths**. No unattributed drift or removal was found; HEAD/index metadata matched the retained baseline.
- Raycast's separately announced Manager change and new Manager test were matched to its exact reported SHA/size/mtime/ctime handback, seq173. They were not changed by Graph. The old baseline is retained, not rewritten to conceal drift.

The exact focused commands, preceded by the hygiene/inert check, were:

```bash
TOCKTEAM_GRAPH_POLICY_INPUT=<candidate>/parent-source-admission.json "$node" --test --test-isolation=none <new-source-root>/check-source-owner-exclusion.mjs
"$node" --test --test-isolation=none tests/tocktutor-graph-owner-readiness.test.ts tests/tocktutor-graph-prepared-evidence.test.ts tests/tocktutor-graph-session-binding.test.ts tests/tocktutor-graph-tool-evidence.test.ts
"$node" node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false --allowJs --checkJs false --target ES2024 --module NodeNext --moduleResolution NodeNext --types node --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck tests/tocktutor-graph-owner-readiness.test.ts tests/tocktutor-graph-prepared-evidence.test.ts tests/tocktutor-graph-tool-evidence.test.ts
```

Initial verification setup failures are retained, not counted as product bugs or green checks: an explicit-entry TypeScript command first omitted `--ignoreConfig`; a broader untyped-JavaScript/legacy session-binding-fixture check then failed. The established focused owning command passed without changing those files. A data-only census initially used a 1 MiB convenience cap for the larger retained census; its corrected bounded 4 MiB read passed before any source-admission file was written. No native clock or lease existed in any of these operations.

## Remaining Gates and Blocker

The approved normal public `subagent` and `subagent_supervisor` APIs are not exposed in this session. The prior public coordinator is absent from the current Intercom roster and has not supplied a new live-role confirmation. Graph Startup Check .10 explicitly reports no such exposed APIs and remains source-only; it must not be borrowed as an executor. No SDK/CLI/socket/alternate-executor fallback or global/tool refresh is authorized.

Therefore effective definition GET, live coordinator role, exact narrow predelegation, fresh-owner admission, and the separately released Stage 0/1/2 native checks have **not** occurred for this candidate. Restoring an operator-owned session with the approved public verification tools is required before continuing. Revalidate current inputs and all source/role/definition gates first; do not silently adopt or renew anything.

The unchanged original deadlines, reserves, exact job/root/worker/source/digest checks, and conditional launch rules remain mandatory. A saved `admissionPassed` file is insufficient: require complete successful command output after its final reply-headroom check. A normal late refusal remains terminal for that attempt.

No claim is made about mapped images, atomic later source import/OpenSSL consumption, final recorder health, historical whole-host/broker closure, or full source-process closure. Historical contrast `4.497629938189608:1` and the final-query timeout remain unresolved and unverified. Current source readiness is not Graph acceptance. All four screenshot leaves remain uncaptured/unpublished; human visual acceptance remains pending. Parent tasks `tockteam-nq5v.24.5` and `tockteam-nq5v.24` remain open.
