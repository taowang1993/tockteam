# Bulk Read Policy and Unreturned Descriptor Evidence

Before-read behavior passed a genuine RED/GREEN cycle. The same16631B/SHA d346bcd4444dab1cc6d3ad87f0d32305050c95ecc9b10e904ce73eed73ab3b2a test first failed only for missing callbacks on internal verification and receipt bulk reads, after a healthy writer, receipt, seal/restoration and removal. The minimum private read-policy change then passed. Actual owned tool terminals were8457b2/exit1 for the intended RED and e95cb9/exit0 for GREEN; both are retired. Neither physical test was retried.

GREEN recorded one empty wx-writer callback and two bulk-reader callbacks before their first read, on descriptor generations3 and4. Both reader lifetimes reused numeric fd14 and each read the complete1MiB payload. An ordinary restored read added no callback. The three mutation snapshots retained mutationEvents2 and the same event digest; all descriptors retired, all bindings restored and the root was removed. Each run had two passing unchanged resource samples.

## Private Change

The stage2 witness46743B/SHA ef8a283ee23738adb80e2afdee0ca6687b61f357e449df10cbac0a5a53a5e16c adds policy inside contents() before its existing full-byte verification loop and on a known hooked readonly open before its FD returns. It keeps creator lineage, full selected-metadata checks, the original hash/EOF checks and existing close paths. Rename verification passes the known moved entry identity explicitly; rename/overwrite coverage remains pending.

The original witness, product, reader, hash module, owner and recipe were not changed. No native policy addon was compiled, loaded or called. Policy remains a pure recording callback in these tests; cache behavior, memory benefit and performance gain are unevaluated.

## Failure Test and Preserved Checker Refusal

One separate injected unreturned-writer test passed1/1 with child status0: the callback bound a complete empty-file receipt to the retained writer dev/ino/UID BEFORE promoting it to cleanup authority, then threw the exact injected Error. The writer FD was closed (EBADF), the witness stayed failed, all resource counts reached0, original snapshot schema/epoch/digest stayed intact, the separate ledger recorded1attempt/1error/0returns/0unknown and receipt-backed removal completed. Its two resource rows passed. The outcome flags were injected test data, not observed native state.

The outer wrapper actually exited2 and remains FAILED: its UID check compared the receipt's canonical string '501' to number501. The original result/classification and terminal were preserved. A separately reviewed metadata-only reader checked the original failure, Root/source GO decisions, terminal/result/source joins, exact string UID/dev/ino bindings and every remaining saved-data gate. That reader exited0 and admitted the finite child-test evidence separately. It performed0newtests,0newresource samples and0native calls; the physical test was not rerun and the failed wrapper was not reclassified.

## Review and Remaining Work

Current Root and independent source/launch/saved-data reviews applied simplification, security/hardening and performance perspectives with0 material findings. Two earlier source-only candidates each had1finding and were never run: missing direct receipt-to-writer binding, and missing explicit GO-decision checks in the first saved-data reader. Their corrected versions and original findings are retained.

Next numeric-FD writer test9192B/SHA9dca9916b73192082a14f208321602c4e5254d0c763e1f4cd8b21c5b864c38c6 is SOURCE UNRUN. It needs an exact reviewed tiny scope, meaningful baseline RED and the minimum caller-owned FD change. Numeric writes, promise guards, rename/overwrite, other callback/close/borrowed-FD failures, complete ledger compatibility, full-owner source closure and actual bulk native integration remain unfinished.

The full64-menu comparison, historical735.324ms Node gap, broader native/installed/provider/human acceptance and full37-group/131-clause objective remain open. No large setup, benchmark, old profile replay or retired-process query occurred at this checkpoint.
