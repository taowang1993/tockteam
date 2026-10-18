# Graph Preclock Approval Rehearsal

## Outcome

**HOLD. The single real transport rehearsal did not fit its fixed 30-second window. No genuine Graph child, native clock, job, app, CDP session, screenshot, or publication was started. The one conditionally authorized fresh Graph attempt remains unconsumed and blocked.**

The production Parent reader expired while the independent artifact was absent. The reviewer subsequently returned a late rejected-artifact receipt. This is not proof that the intended synthetic-reason rejection reached the reader. Neither a late rejection nor source review renews this request or admits a live packet. No retry, replacement window, clock extension, or duplicate rehearsal followed.

The original 1,200,000 ms overall limit, 300,000 ms job limit, 690,000 ms app/cleanup reserve, 60,000 ms handoff, and other gates remain unchanged. Owners `48389`, `8712`, `16495`, `22680`, `26398`, and `40771` remain excluded. Old attempts and their resources remain frozen.

## Changes and Source Review

Only these new repository code/test assets were developed for the scheduling correction:

- `scripts/tocktutor-graph-approval.mjs`: original-clock reserve checks, at-most-30,000 ms approval window, exact input/verdict bindings, and only-absent polling. Rejected, malformed, late, or changed inputs terminate admission.
- `scripts/tocktutor-graph-prepare-approval.mjs`: independent data/source checker and no-replace private verdict publication. It retains the reviewed policy, entry, plan, source/configuration, Stage 0, and exclusion checks; synthetic mode rejects before manufacturing native facts or invoking native authority.
- `tests/tocktutor-graph-approval.test.ts`: timing, overflow, rejection/binding/tampering, expiry, required-input disappearance, synthetic writer, and no-overwrite cases.

Reviewer .10 reported **0 confirmed material source findings** in those three files. This was source review, not an independent test run, live-branch verification, readiness promise, or execution grant. The reviewer later examined the separate synthetic setup, schema, fixed checker invocation, request producer, and Parent reader wrapper before the real window was created.

The two-leaf publication is intentionally fail-closed: an observed transient two-link file is not retried as if it were absent. There is no guaranteed-success transport claim.

## Confirmed Review Findings

**Total: 1 confirmed finding; fixed and regression-tested before the actual rehearsal.**

1. **[P2] Exact formatted assertion-message comparison misclassified a genuine rejection.** Impact: the new rehearsal wrapper could incorrectly report failure even when the production reader had received the intended rejected artifact. Affected path: `/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-approval-transport-SYNTHETIC.noindex-JRQWtN/transport-parent-reader.mjs`. Fix: preserve structured error fields and require `ERR_ASSERTION`, actual `rejected`, expected `approved`, operator `strictEqual`, the reason prefix, and the bound synthetic artifact. Verification: a separate unit-only fixture drove the real production writer/reader and extracted the actual wrapper catch/predicate; it failed with `false !== true` before the fix and passed 1/1 afterward. Reviewer .10 then reported 0 remaining material source findings in the delta. The later real rehearsal failed for expiry/absence, not this fixed classification bug.

The timing miss below is an operational blocker, not a confirmed Graph product bug.

## Actual Transport Timing

This was one real normal-message → ready reviewer checker → independent artifact → production reader transport attempt. No genuine native lease was used. The enclosing overall-clock fields, owner, session, policy digest, and packet were explicitly synthetic/inert. Only the 30-second review window and transport measurements used real elapsed wall time. No synthetic file was placed in a live approval slot.

- Request created: `1792046637234` ms (`2026-10-15T06:43:57.234Z`).
- Fixed deadline: `1792046667234` ms (`06:44:27.234Z`).
- Reviewer normal-message received/injected: `1792046651110` ms, **13,876 ms after request**, leaving 16,124 ms. This is message metadata, not checker/model execution start.
- Parent production reader started: `1792046666850` ms, **29,616 ms after request**.
- Reader finished: `1792046667251` ms, **30,017 ms after request**. Reader duration: **401.324166 ms**.
- Parent result: `GRAPH_APPROVAL_WINDOW_EXPIRED`; artifact absent (`ENOENT`); `released: false`; `expectedRejection: false`.
- The request full nine-field identity matched the producer's original identity at the reader.
- Reviewer executed the one fixed command, returned exit 1 and a rejected, private singleton receipt. Artifact mtime: `1792046668399.333164` ms, **31,165.333164 ms after request / 1,165.333164 ms after deadline**. Final singleton ctime: `1792046668404.201585` ms, 1,170.201585 ms after deadline.

The returned mtime/ctime are file-metadata proxies, **not an exact link/publication timestamp**. Source order and the returned singleton receipt establish that publication completed before the checker returned, but exact shell/checker start and return times are unknown. The failure body and `checkedAt` were not read. Do not infer the intended synthetic rejection reason from `verdict: rejected` alone. Parent's earlier absent/expired observation and the later rejected artifact are consistent.

The reviewer adopted STOP after the already completed single invocation; no later command, read, repair, write, or retry followed. All inputs and outputs remain preserved. No attribution to a particular provider, model, broker, shell, or checker delay is established beyond the measured points above.

## Frozen Evidence

Parent observation, SHA-256 `428a7e8b7a51a7fdff2a229b22adbc853e0a1d4cd3ca76433e33cd93c383da8c`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-approval-transport-SYNTHETIC.noindex-JRQWtN/transport-observation.json
```

Request, SHA-256 `8ecbdc9b7a2bc2e50b50af31da24683508bb3cae4eb6d50dc8a76dde0b48254d`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-approval-transport-SYNTHETIC.noindex-JRQWtN/source/independent-prepare-request.json
```

Independent preclock review, SHA-256 `794f700e573bec05790d202ad69bafd86ed2ef5f54b2a384a99d4be86d66ad6d`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-reviewer-SYNTHETIC.noindex-JSjZBj/preclock-review.json
```

Late independent artifact, SHA-256 `acd502fd5be0ea014539193a11beae72e2c0cebb0648c749cd10d2566532e99b`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-reviewer-SYNTHETIC.noindex-JSjZBj/independent-final-verdict.json
```

Frozen code SHA-256 pins:

- Approval reader: `84e3d65f26d5f94d5c3a98f8e6d357f1319fd3dab55bf96918dde36f046d90c3`.
- Independent checker: `f878d6d1765e64cfc571259341de7c1637cf28b9dbfd5d94a351bc9285d3a1b9`.
- Repository tests: `7a708a01e3e01629c0f54896682323890e21ca7e557229971608a55bf5ca78ba`.
- Corrected Parent wrapper: `ddb31e989d06f89dfa6f70b2abbf12d4cb465d198305d978e1364f66874d28b6`.
- Separate wrapper unit regression: `10f69a5bf30d3dfcc6dc687fb498dcb2724d3c049a387a48da0f8b52c1747188`.
- Single-use synthetic request producer: `88dee6197d4d915c994f1e0f7d82ce295c443c2d86b06ac455678f425af4d3ca`.

Do not rerun the consumed producer, checker, or reader invocation to renew this evidence.

## Verification

Each configuration-consuming Node command used the pinned inert Perl check and the reviewed environment hygiene before launch. The inert checker SHA-256 was `0ff4ebed50e338196727e51e0349a793a2aa2a2d6de9da722617cec2c7f4d4fc`; the OpenSSL configuration SHA-256 remained `33251bd9a351ff125255b070a1e25c29f47856e8932c8996e43668e1301ff8a6`. No global configuration was changed.

Focused suite: **150/150 passed, 0 skipped** (35 new plus 115 existing focused cases):

```sh
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test --test-isolation=none tests/tocktutor-graph-approval.test.ts tests/tocktutor-graph-owner-readiness.test.ts tests/tocktutor-graph-prepared-evidence.test.ts tests/tocktutor-graph-session-binding.test.ts tests/tocktutor-graph-tool-evidence.test.ts
```

Owning strict no-emit check passed after correcting a test-only `assert.throws` overload. **`checkJs: false` means this is not static checking of the new JavaScript implementations.**

```sh
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false --allowJs --checkJs false --target ES2024 --module NodeNext --moduleResolution NodeNext --types node --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck tests/tocktutor-graph-approval.test.ts
```

The actual-wrapper unit regression passed **1/1, 0 skipped**, after its recorded RED:

```sh
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-approval-transport-SYNTHETIC.noindex-JRQWtN/transport-wrapper-regression.test.mjs
```

The three new repository files had no whitespace diagnostics. Source-preservation bookkeeping checked all **2,896 original protected file tuples plus Git HEAD/index**, with zero changes against the unchanged original baseline. Read-only Git status was inspected; unrelated dirty changes were not touched. The externally owned capture-handoff script and test were not edited. No product/root build, install, update, staging, commit, push, or native/PID/session/log-body probe was performed. Source-only/test commands returned; no browser/app/server run was launched or left running.

## Remaining Gates

The actual timely rejection transport is unproved. The full genuine live verification branch, fresh Stage 0 compatibility, exact live input/startup/template/module closure, reviewer live readiness, actual-child environment timeout fence, and bounded live handoff fitness remain unverified. Source defaults and absent turn-budget metadata do not prove actual child settings, pending expiry, unlimited turns, or a cause for the old hold ending.

The proposed actual-child timeout fence has **not** been implemented or reviewed as a live profile. No fresh live source/profile or native owner was created. Any further scheduling decision must precede a separately authorized, independently reviewed operation; do not silently widen this consumed window or dispatch because source-only tests passed.

`tockteam-nq5v.24.6`, `.24.5`, and `.24` remain open. The requested four screenshots and real Graph/visual acceptance remain incomplete.
