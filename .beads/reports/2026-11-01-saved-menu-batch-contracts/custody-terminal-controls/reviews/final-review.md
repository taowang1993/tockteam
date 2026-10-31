# Saved-menu Custody Controls Final Review Addendum

Review date: 2026-11-01

This addendum preserves the prior review at `work/saved-menu-custody-controls-final-review.md` (SHA-256 `dd893744ebe26f1c935f5b3a95d4ba13404062b34c67be96419f9cadc4d78c60`) and rechecks its result-save finding against the new frozen source. It does not modify or replace that historical note.

## Current result-save behavior

The exact current control suite is `work/saved-menu-custody-controls-coverage-02.noindex`, manifest SHA-256 `0b2a0fde84169c65364fcc267b42b4ed8996332c6c1e55f076799b7e154b5aca`; saved run SHA-256 `b43d5e745e0aa19e1605633770fe43095c3e93b2996b2bfb80a1cac72258e773`. Its receipt reports 23/23 passing: 15 parent-boundary cases plus 8 child-protocol cases. The current parent supervisor is pinned to `a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701`; the new result test is `26f9261776e7ab15ff9c804fb25a01e0e55ddf2eed2abc2fcbcd419e4555685e`; the fixture is `b850a8765314a2e68fa780683c1d4395316828b7fa754195ca44b4f252aa5609`.

I applied the Code Simplification, Security and Hardening, and Performance Optimization review references. I inspected the final diff and saved cycle-06 receipts only; I did not rerun tests or perform process, resource, child, or native checks.

The previous finding is **resolved for this controlled source**. The report’s `complete` field is now explicitly marked `completionAssessmentOnly: true`; it represents the checks completed before report persistence and cannot certify its own save. The terminal stdout summary separately sets `resultSaved` only after the exclusive write and the subsequent owner check both succeed. It computes terminal `complete` as the assessment plus acknowledged save and zero faults, and records `resultSaveFailure` and exits nonzero on either failure (`saved-menu-snapshot-custody-supervisor.mjs:378–393`).

The saved cycle-06 RED (`exec-result.json` SHA-256 `8e6b7e3c43ba4b42225020478b48270f66c6f59d09e1332477195cb2883aa64a`) failed both new cases: a write failure and a post-write owner-check failure each exposed the stale success summary. The GREEN (`d1032f0514d99de9418b2a4395037c832123af6a2f288a68dc7a7c51e220f317`) passes both. The current result test verifies that a write failure has no report, reports `complete: false` and `resultSaved: false`, retains the save error, confirms cleanup, and exits 1; its second case verifies the post-write failure leaves only the assessment-marked report while the terminal summary withholds completion and exits 1.

**Current confirmed findings: 0.** The prior P2 is closed against this source and coverage. The three earlier bounded-control regressions recorded in the prior note (late removal after lifecycle abandonment, oversized diagnostic report, and unbounded cleanup census attempts) remain fixed in this checkpoint.

## Acceptance boundary

Any later preparer or analyzer must combine the assessment report with terminal stdout, the actual zero exit status, and the cleanup/terminal evidence before treating a phase as complete. A report with `completionAssessmentOnly: true` is not a terminal success receipt, including when it exists after a post-write ownership-check failure.

The suite still uses injected fake process, census, signal, resource, clock, and progress ports and small creator-owned filesystem fixtures. Its frozen manifest marks actual child launch, OS queries/signals, host resource reads, and native loading false. The real parent/preparer execution, real custody actor, live `ps`/signal behavior, native/large/timing gates, and any consumer that joins terminal evidence remain unverified. This is controlled-foundation evidence only and grants no launch approval.
