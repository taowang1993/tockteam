# Current Source Fixture Repairs

Four confirmed P2 test-fixture findings are fixed. Product and runtime source are unchanged.

1. **P2 — Stale Workflow Guard Literal.** `tests/launcher-renderer-build.test.ts` rejected equivalent success/error guards after passive refresh split the former combined condition. The assertion now checks both guards inside `renderSearch`; interaction-blocking checks remain.
2. **P2 — Former HUD Presenter Option.** `tests/user-raycast-command-owner-main.test.ts` called the removed direct option. It now calls the production session factory in all three modes, checks live/mismatched/stale owner predicates and preserves exact argument forwarding.
3. **P2 — Missing Feedback Cleanup Closure.** `tests/user-raycast-command-owner-renderer.test.ts` omitted `clearUserFeedback` from its VM. It now evaluates the actual production initializer against the fixture state.
4. **P2 — Missing Refresh State.** `tests/user-raycast-installation-main.test.ts` omitted `pendingRefreshSearchGeneration` from the extracted rescan closure. It now supplies the production initial `undefined` value.

All four were exercised by the final seven-file focused selection: **75 passes, zero failures/skips**, session 59997 exit 0. All eight observed actors retired, the private root was removed and protected snapshots matched. Direct staged TypeScript `--noEmit --incremental false --pretty false` exited 0 (67069), with an empty log; its exact empty temporary root was removed. Root and independent final review applied all three review references and found zero remaining findings. The exact selected files, arguments and bytes are retained in the focused receipt/inventory.

The original broad run remains a failure: **6,924 passes, four failures, 47 skips, zero cancellations**, 6,975 tests, session 15458 exit 1. All 2,245 observed actors retired and 16,340 tracked files, 207 outputs and five staged inputs matched; the cache inventory was unchanged. Its original receipt retains `retired:false` and 217 residual root entries. The separate reviewed helper exited 0, inventoried 1,487 entries and removed only that exact owned root. The intermediate focused attempt also remains a failure (62265: 74 passes, one new callback-identity assertion failure); the correction validates the wrapped predicate and compares every remaining argument.

A fresh clean-head full rerun is pending under **.8.4.15**. This report claims only the focused fixture correction. The two prohibited tests and one display-held test remain held; provider, native, coordinated build/stage, matrix and human acceptance are separate. Existing signed f25/dDaNco remains reusable because these repairs change only tests.

Evidence originates in `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-root-source.noindex-z6defF`. Only before/after integrity snapshots are gzip-compressed; verification pins both original and archive bytes and hashes. No app, build, account or foreground action was started for these repairs.
