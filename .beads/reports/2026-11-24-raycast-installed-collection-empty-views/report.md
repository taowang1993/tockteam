# Installed Grid and List Empty Views

The installed Mac build `a8a7f128` displayed the extension’s Grid and List empty views. With zero matching results, each view showed its description and two named actions. Acknowledging the Grid, switching to the List and acknowledging the List delivered three callbacks through the same extension process. [Grid screenshot](images/packaged-collection-empty-grid.png) · [List screenshot](images/packaged-collection-empty-list.png)

While the extension was loading, each collection hid its empty view and both actions. Back returned to search and the worker exited. The signed renderer matched the archive. This check adds installed evidence for the empty and loading portions of clause 3. Across 131 clauses, 109 now have desktop observations and 103 have installed observations. [Collection results](evidence/collection.json)

The app quit normally. A later command in the same session hit a reporting error after it returned to search, giving the combined check exit code 1. Both focus checkpoints reported zero focused windows. All 180 observed processes stopped, and the temporary app and its 1,389-entry profile were removed. [Recorder error](evidence/ordinary-recorder-error.json) · [Cleanup](evidence/cleanup.json)
