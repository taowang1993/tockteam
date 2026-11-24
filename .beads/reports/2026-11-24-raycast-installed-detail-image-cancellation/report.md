# Back During a Pending Detail Image

The installed Mac launcher showed the Detail command while its extension worker requested one image from the private test server. The server withheld its response. Back to Search started 81 ms after the GET arrived. The connection closed 36 ms later, before the server started cleanup and well before the 15-second worker timeout. The server sent zero bytes, search returned and the command worker exited. [Request and timing](evidence/back-cancellation.json)

The renderer made zero HTTP requests. The launcher reported zero focused windows before and after the interaction and quit normally. All 237 observed processes exited. Cleanup removed the app and its 1,368-entry private profile. The concurrency limit remains covered by source tests. [Signed session](evidence/signed-run.json) · [Cleanup](evidence/cleanup.json)

The first recorder stopped at a duplicated command title. The second opened the command and saw a real GET, then waited for a predicted accessible name until the UI displayed Image Unavailable. The final check used the live connection as the signal for Back. Four tests cover duplicate titles, timely client cancellation, worker timeout and server closure. [First attempt](evidence/first-search.json) · [Second attempt](evidence/timeout-run.json) · [Recorder tests](evidence/observer-tests.log)
