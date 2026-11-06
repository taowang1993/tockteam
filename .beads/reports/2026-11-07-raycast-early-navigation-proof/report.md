# Early Navigation and Symbol Grid App Checks

The packaged icon scene now dispatches Enable and Back in one browser task, while the current Enable control is pending. It re-queries that control because the renderer replaces buttons during synchronous painting. The flow then requires both command rows to appear in root search.

Both app sessions also check the actual symbol UL and its LI children: four columns, 32 choices, and computed list-style type and image set to none. The existing icon persistence, screenshot sampling, preference hiding, command-owned artwork, reset and reopening checks remain.

Three unchanged helper tests demonstrate the ordering before acknowledgement, replacement of the pending button, and refusal of unavailable controls before any action. The deferred initial helper failed all three; the synchronous helper passes all three. The combined proof tests pass 48/48, the typecheck exits 0 without diagnostics, and the selected source files remain unchanged across those checks. Root and independent reviews applied all three review perspectives with no remaining findings.

This changes the external app verifier and its tests. The accepted CPU03 Main and Launcher maps still bind the unchanged product source for commits 240e67e6 and 0d7fa867. The fresh app input contains their rebuilt JS files. Actual packaged runtime verification is the next step; these source and helper checks do not close either product bug.
