# Back After Editing an Extension Search

Back and Escape now wait for the pending search update and use the current Back action on the same command screen.

The previous signed app could leave the Open With chooser open if the user cleared the search and immediately pressed Escape. The SDK had already assigned a new Back action to the updated screen. The launcher sent the old action with the new revision.

I replayed the same keypress and delayed search reply against both renderers. The original sent navigation-7 with revision 8. The fix sent navigation-8 with revision 8 and returned to the original Detail. Clearing the query, paging, failure recovery and the later Back button also passed. The comparison used Chromium offscreen with the signed SDK worker and a private application catalog. [Original run](evidence/before-renderer-and-worker.json) · [Fixed run](evidence/after-renderer-and-worker.json)

Four regression cases failed on the previous code. All 157 related cases passed with the fix, including seven callback cases run in their own private workspace. A fifth regression case verified that Back leaves a replacement command open even when it reuses the same screen key. TypeScript reported zero diagnostics across 1636 files. [Regression failures](evidence/red.tap.gz) · [Related tests](evidence/related.tap) · [Seven callback cases](evidence/open-with-callbacks.tap)

Both browser sessions closed and all observed processes exited. The original run returned 1 for the wrong Back action. Its temporary profile was removed separately. An earlier recording attempt also returned 1 because its diagnostic helper was unavailable in the page. [Original cleanup](evidence/before-cleanup.json) · [Fixed process record](evidence/after-processes.json) · [Earlier recorder result](evidence/recorder-attempt.json)

The preceding chooser report recorded 23 delivered frames, including one ready message. Its proof JSON used the name readyFrames for that total. This report records the two counts separately. Full package and installed acceptance are tracked against their own source revisions.
