# Cache Recovery: Keep an Interrupted Unicode Write From Blocking Good Data

## Result and Scope

**One confirmed defect fixed; task `tockteam-qwzg.8.2.8.8` and full Cache acceptance remain open.** This continuation changes only the private backend and its focused tests: `src/user-raycast-cache.ts`, `tests/user-raycast-durable-cache.test.ts`. The production delta is nine net lines. No budget, schema, public API, path authority, repair, native recovery or notification policy changed. The existing data, UI, shared product artifacts and frozen plans remain untouched.

## Confirmed Findings

**Total: 1 confirmed source defect, fixed and reverified.** Verification gaps below are not additional confirmed bugs.

1. **[P2] Medium — A partial UTF-8 write became unreadable bookkeeping and blocked valid Cache values.**
   - Impact: a first-party write interrupted after the opening quote and first byte of `🪴` retained a proven-owned two-byte candidate. Reconciliation decoded that incomplete sequence as text and re-encoded its replacement character for hashing. The stored physical length and that new checksum could no longer agree, causing `Cache Needs Owner` during receipt settlement and preventing subsequent valid reads or safe cleanup.
   - Affected path: `src/user-raycast-cache.ts:262–281, 437–438`.
   - Fix/status: hash and validate the actual bounded bytes for payloads and known partial candidates. Reuse the existing no-follow, descriptor/path-identity, mode/link/size admission; never grant ownership by filename. Complete returned values must decode to a string whose canonical JSON bytes exactly match the file. Incomplete bytes stay work-only, not a returned value. The assertion-level RED expected the explicit cleanup/retry outcome but received `Cache Needs Owner: Value checksum changed`. Fresh GREEN preserves the old value and previous references through reconciliation, then safely admits the retried value with exactly one callback.

Parent self-review applied **all three references**: simplification, security/hardening and performance/operability. A small private raw-byte reader is necessary because the existing bounded text reader intentionally returns decoded text; that shared reader is unchanged. The existing file-admission boundary is reused rather than replaced. All raw/parsed payload callers were traced; allocation and ownership records retain their separate formats. Reads remain bounded to the approved 10 MiB, loops handle partial/short reads, and no performance improvement or same-user race confinement is claimed. Files stay below the review size threshold: backend 574 lines, tests 942 lines.

## Fresh Evidence

```sh
node /tmp/tockteam-cache-failures-20261005.noindex-KSq6Sl/run.mjs final-failure-regression \
  tests/user-raycast-durable-cache.test.ts tests/user-raycast-cache.test.ts \
  tests/user-raycast-storage.test.ts tests/user-raycast-install.test.ts \
  tests/user-raycast-action-aliases.test.ts tests/user-raycast-environment.test.ts \
  tests/user-raycast-launch.test.ts
pnpm exec tsc --noEmit
```

**156 passed, zero failed/cancelled/skipped/pending:** 71 native Cache checks and 85 focused existing checks. This adds 18 checks to the previous 138. Typecheck and scoped tracked whitespace checks returned zero; both untracked source/test files separately passed trailing-whitespace/final-newline checks.

Exact reviewed binary: Node **24.20.0**, SQLite **3.53.4**, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The public API bundle stays byte-identical (`527f0a76…`), with the same five source inputs and exactly `node:crypto`, `node:http`, `react` externals. SQLite stays private.

```text
/tmp/tockteam-cache-failures-20261005.noindex-KSq6Sl/unicode-interruption-red-return.json
/tmp/tockteam-cache-failures-20261005.noindex-KSq6Sl/final-failure-regression-return.json
/tmp/tockteam-cache-failures-20261005.noindex-KSq6Sl/final-source-return.json
```

## Required Gate Map

The following mapping distinguishes fresh actual-native evidence from deliberately injected boundaries. It is not a claim that every arbitrary crash is automatically recoverable.

- **Data/recency/allocation exhaustion:** seven new safe-integer-exhaustion cases reject set/remove/clear without changing database, allocation bytes, payload inventory or callbacks. Data/allocation exhaustion still permits a separately admitted ordinary get. The existing exhausted-touch case also passes.
- **Owned partial payload/reconciliation:** the new failing-first multibyte prefix case now passes. The existing failed-write/cleanup-rollback case passes. Empty candidates from the Identity interruption also remain owned work. Partial and premature-EOF filesystem reads have two additional checks; the latter publishes no failed read or recency update.
- **Actual process interruption:** five independently spawned exact-runtime workers stop at allocation Intent, candidate Identity, written Payload, immediately before metadata COMMIT and immediately after native COMMIT. Each is then killed and its full group verified absent. Pre-commit writes retain the old value/generation/references and require explicit receipt reconciliation before retry. Post-commit restart exposes the new value and retains the prior snapshot. A subsequent writer emits only its own new event, never replays the dead writer's callbacks. C/P/W totals remain within their distinct ceilings, with no WAL/SHM/temp artifact.
- **Interruption limitations:** these are process crashes, not power-loss/fsync durability experiments. Intent/Identity/early Payload stops occur at actual system-write boundaries; the native-COMMIT stops use exact native calls. Their small-value reserve checks supplement, not replace, the fresh full-reserve A/B/C and large staging-category checks.
- **Torn allocation publication:** two system-boundary injected partial-copy cases preserve damaged bytes and require owner review; no automatic repair follows. Pre-commit intent failure emits nothing. Post-commit finalization failure reports `committed: true` and delivers the known committed event once.
- **Uncertain SQL outcome:** the existing after-native-COMMIT reporting and close failures pass fresh. A new injected, unprovable generation transition emits no guessed event, retains its receipt/database bytes and stops at `Cache Needs Owner`. This is an outcome fault, not a claim about a legal cooperating writer bypassing reconciliation.
- **Runtime/schema/ownership:** all existing version/compile-policy/settings/unsafe-mode, exact-schema, malformed JSON, root/ancestor, mode/link/foreign-file and creation-before-candidate-receipt checks pass. No journal or file is adopted/recreated.
- **Native hot journal:** both actual interrupted-journal cases pass fresh. Read-only calls return `Cache Needs Recovery` without upgrading. Admitted early native recovery removes the known journal, after which `Cache Needs Owner` remains mandatory; nothing is recreated.
- **Serialization/recency/limits:** existing two-command, classification-to-latest-miss, durable LRU, caller capacity, shared logical/encoded/count limits, legacy masks and ordered/reentrant/exception callbacks pass fresh. Whole-call contention measured **294.686 ms**; 250 ms remains a per-native-wait setting, not an API deadline.
- **Logical metadata/physical pages — still open:** current/previous 512 KiB admission-before-allocation boundaries and the actual metadata/native-page exhaustion matrix are not established by this run. The page/touch case remains a system-boundary injected error; settings checks are not an actual Cache page-fill proof. Do not infer full admission safety.
- **Additional creation/publication races — still open:** root/custom/namespace initialization-before-receipt hard stops, additional cleanup/finalization sync failures and expanded concurrent allocation publication branches still need bounded native evidence. The existing unreceipted candidate and changing-publication cases are not universal substitutes.
- **Packaged/installed/broader acceptance — still open:** no shared product build, staging, Desktop/display or installed smoke was authorized or run. Broader SDK, other-platform and release acceptance remain separate gates. No third-party/account/credential/Keychain work was used.

## Custody and Handoff

Fresh proof verifies **2,536 protected tuples unchanged**, including the previous LRU report, UI, other SDK sources, product artifacts and frozen plans. The only separately added peer file is the explicitly peer-owned TockTutor palette analysis report; it was not edited or used as SDK evidence. **108 recorded process groups and seven wrappers are absent**, no temporary product fixtures remain, and retained evidence totals 1,063,657 bytes before this final proof/report.

HEAD remains `41bee1024197498ee72003fc43717959c2c72b22`; the index is empty. No commit or push. UI visual acceptance stays pending and untouched. No Electron restart/release acceptance is inferred from this backend slice.

**Overall Verdict: Unicode Recovery Defect Fixed; Needs Attention for Full Cache Acceptance.** Keep `.8.2.8.8`, its parent and native/installed/full-compatibility gates open for the explicit remaining checks above.
