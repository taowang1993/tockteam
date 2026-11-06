# Search After Early Enablement Navigation

Root search now waits for accepted installation mutations and their search refreshes to settle. Leaving Enable immediately through Back to Search, Escape, or Backspace remains responsive; the returned search results include the newly enabled command. A later rejected mutation cannot release an earlier pending refresh, and a newer refresh starting during the wait is also awaited.

The change is limited to the Main mutation/search ordering and its existing installation test fixture. Original owner/generation checks, mutation errors, menu restoration, search settings, and Core indexing behavior are retained. The cumulative barrier settles even when an operation rejects, so failures do not permanently block search.

Six regression cases use production Main callbacks, the actual renderer for all three Back inputs, real private installation/catalog data, and the real search Core. They cover committed Enable with delayed indexing, an overlapping rejected mutation, an injected rescan rejection followed by recovery, and a newer refresh during an existing wait. No fixture command was imported or executed; no app or native dialog was opened.

Final validation: 86/86 focused tests, zero skips/cancellations; noEmit passed with empty diagnostics. The seven captured source identities/hashes stayed unchanged across both checks; every owned check process group retired. Root and independent all-three-reference review found no material issue.

## Evidence and Limits

- Genuine initial RED02 failed all three Back paths at premature publication of the disabled-command index; identical tests passed GREEN01. The overlapping-rejection RED failed its stale-publication assertion and passed with the cumulative barrier. These receipts are included.
- The first broader run found eight pre-existing fixture failures. A bounded read hook supplied exact Git f539b188 Main source in memory without reverting the checkout and reproduced those same eight failures plus all six new regression failures (33 total, 19 passed, 14 failed). All 18 original top-level test statements and their assertions remain byte-identical. The fixture now exposes its existing fake dialog functions under the two current first-party wrapper names; it invokes no actual native interface.
- Baseline comparison records that an attempted name filter selected all cases and its postprocessor incorrectly expected eight total failures. Actual raw results are retained and classified; no failed receipt was replaced. An earlier new-test setup failure omitted waiting for the initial asynchronous status, and the first typecheck caught a widened test literal; both are preserved separately in work and are not claimed as product REDs.
- The injected rescan-rejection case does not establish the normal loader-error path: Core catches loader failures and reports an error status while retaining the last validated index. The existing Core behavior is unchanged.
- This is source-bound DOM/Main/Core verification. The previously accepted signed app predates this Main change. A fresh built packaged check is still required before closing tockteam-qwzg.8.13.8.2. Native presentation, installed/provider/human acceptance, final source/license audit, performance, and the full 37-group/131-clause goal remain open.

The proof JSON binds exact source/check hashes and retained raw receipt locations. No old app run was replayed and all check jobs are terminal.
