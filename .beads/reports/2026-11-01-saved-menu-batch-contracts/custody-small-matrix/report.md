# Saved-Menu Snapshot Custody: Small Actual Matrix

The private snapshot experiment now has actual child-process evidence for normal completion, an intentional child failure, and watchdog termination. All three read-only evidence collectors passed. The two negative cases retain operational failure; verified cleanup does not turn them into successful work.

This is a finite custody checkpoint under `tockteam-qwzg.8.13.8.1.9.2.2`. It does not resolve the recorded 735.324 ms saved-menu pause or approve a large fixture, native addon load, timing comparison, product integration, or the full compatibility goal.

## Actual Outcomes

| Case | Preparation Receipt / Exit | Parent Receipt / Exit | Actual Child Terminal State | Operational Complete | Collector Receipt / Exit |
| --- | --- | --- | --- | --- | --- |
| Success | `c7768a` / 0 | `e38eda` / 0 | Code 0 | true | `f534a4` / 0 |
| Intentional Failure | `60f5cf` / 0 | `60fcb2` / 1 | Code 7 | false | `e43d49` / 0 |
| Watchdog | `6acc4e` / 0 | `af65d2` / 1 | SIGTERM, null exit code | false | `330f43` / 0 |

For every case, the actual parent captured its newly launched child before releasing work, awaited its close, confirmed the final eligible/remaining/unresolved/unknown-group counts were zero, drained the lifecycle, saved terminal evidence, and confirmed removal of its known empty temporary directory. The collector independently checked temporary-path absence and the exact owner, runtime, 11 frozen source files, child log, six checkpoints, and saved tool-return envelopes. All recorded SecurityAgent row arrays are empty. No historical PID or process group was queried during collection or archival.

The three actual actor roots, identified by suffix `dac729f9-cf01-4135-9dd6-438ae99a2efc`, `b07634a3-add0-4c24-a7ba-8c541d06177d`, and `88ddb574-1d49-401f-8422-6db24c11eeaa`, retain their metadata and source snapshots. Only each creator-owned empty `<phase>-tmp.noindex` was removed. This does not establish large-tree cleanup or confinement from other code running as the same user.

There are six new actual resource samples: one before each preparer's owner/source mutation and one before each child launch. All passed the unchanged limits: 4 GiB available, 512 MiB free, 8 GiB total memory, at most 2 GiB RSS, 12 GiB free disk, and at least 4 GiB for a known nonzero process limit. All process-constraint readings were zero and remain classified as unknown. Samples are estimates at those boundaries, not reservations. No retry, forced GC, cache purge, or lower floor was used. Collectors replayed recorded resource values and made no new host resource calls.

Actor evidence is explicitly marked truncated because command text is projected to 96 characters; complete command byte counts and SHA-256 digests are retained. Counts, identities and hashes are bounded evidence, not full command text or a sandbox claim.

## Receipt and Source Binding

Execution stayed at repository HEAD `96552b573b87e7f7a39ff9202a7fdf7f4f3ed9d6`. The exact staged Node is 24.20.0, arm64, ABI 137, V8 `13.6.233.17-node.53`, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The minimal environment preserved HOME and disabled compile caching. No Electron, GUI, Keychain, account, profile, build, installed-app, or third-party command work occurred.

The launch plan is SHA-256 `58f2ed45cad88a3277de4c7241b0d0e6c393904aafdadf36237d5c35787a2e18`; its independent conditional small-run review is `2aaaa3e4fc7ed47549f1e321261f5e5cd825359e8f0a70ab08f0f448eb7a0c74`. External checks authenticated Node and all 14 reviewed programs before evaluation; parent/collector preflights also bound each owner and 11 frozen modules. The preserved review draft differs only in a corrected transcription of the assessment hash.

Root matched nine saved preparation/parent/collector execution objects to the actual tool returns from this session. Saved checksums alone cannot authenticate a tool's origin. The pure assessor, read-only collector, origin record and matrix summary all retain that external-trust requirement. Neither saved PID metadata nor a self-authored receipt grants operating-system authority.

The joined matrix is `matrix.json`, SHA-256 `672c39c0482c81a3720ca6feb8fe524feea563cdaebf9afd0143cb442e847ed5`. Its metadata-only aggregation completed as `a1f390`, exit 0. An earlier aggregation attempt `dcd316`, exit 1, read the created-event field as `identity` instead of `rootIdentity`; it failed before any output write. Its actual failure receipt is preserved. Correcting that summary helper required no child rerun and is not a behavioral TDD failure or a product finding.

## Pure Contract Evidence

| History | RED Receipt / Exit / Passed | GREEN Receipt / Exit / Passed |
| --- | --- | --- |
| Reject False Completion From an Exit-1 Invocation | `d1316f` / 1 / 0 of 1 | `36d8e1` / 0 / 1 of 1 |
| Bind Owner, Summary, Cleanup and All Three Outcomes | `39a32e` / 1 / 2 of 12 | `ebf37a` / 0 / 12 of 12 |

The final pure check used the staged Node with `--test --test-concurrency=4` and only `saved-menu-snapshot-custody-assessment.test.mjs` and `saved-menu-snapshot-custody-assessment-boundaries.test.mjs` from the frozen `saved-menu-custody-assessment-cycle-02-green.noindex` directory. Both cycles preserve exact source, fixture, tests, manifest and raw result bytes; no checks were skipped or cancelled. Fake fixture identities were never sent to OS APIs. The earlier controlled 23-check parent/protocol foundation remains separately committed at HEAD `96552b57`; those simulated process/resource/clock checks are distinct from these three actual cases.

Current program hashes: preparer `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b`; assessor `c8149831f58e681ec2d4c9b5a1eb67902ae9bc15e7c949281788086b66b053bb`; collector `6faafe2cc3854727b23eb90ee31c6357b02e87282deb3238b1cbb0c726c13201`; parent `a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701`; child `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec`.

## Review and Remaining Acceptance

Confirmed product findings in this checkpoint: **0**. Four archive-tooling findings were corrected; none changes the actual custody evidence. The first three were found statically before execution:

1. **P2 — The draft archive preflight rejected its six declared standalone inputs.** `archive-saved-menu-custody-small.mjs` now admits only the six exact reviewed extras and reconciles the 129 rooted leaves separately from all 135 files.
2. **P2 — Repeated archive inspections reused a populated duplicate-detection set.** The same helper now creates a fresh set per inspection and compares each complete leaf set, so a normal second inspection is valid.
3. **P2 — The draft used an unbounded descriptor read after checking initial size.** The helper now reads in bounded chunks with a maximum-plus-one overflow check, uses no-follow/nonblocking opens, and retains operation and close errors. Output directories also retain their creator identities.
4. **P2 — The root-field allowlist had the wrong expected lexical order.** The first archive invocation, `d1f8de` exit 1, stopped at that metadata check before creating the destination. The helper now sorts both sides of the exact field-set comparison. The failed receipt and source are preserved; no child or resource phase was repeated.

The unexecuted draft is preserved byte-for-byte. The preparer, pure assessment, concrete launch plan and actual saved matrix receive separate reviews; the final independent note at `reviews/post-review.md` applies simplification, security/hardening and performance perspectives. Publication review covers the archive corrections. The archive preserves 135 original files across eight exact roots and six additional reviewed inputs, totaling 600,841 source bytes, plus its pinned summary, origin record, reviews and publication metadata. `checks.json` and `SHA256SUMS` bind the archive's exact bytes.

Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. The compatibility ledger is unchanged: 277 verification entries and 1,057 source pins, SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. All full-goal and requirement-audit completion flags remain false.

Next is the bounded comparison driver using the original 64-install disk recipe and equivalent measurement instrumentation. Its small composition checks and separate implementation/launch review must pass before one new large/native/timing comparison. The original resident attempt, native/visual/fidelity/provider/installed/release/human acceptance, and the full 37 groups / 131 clauses / three exclusions plus approved extra controls remain open.
