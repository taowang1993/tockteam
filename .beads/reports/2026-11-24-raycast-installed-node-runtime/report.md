# Node Runtime in the Installed App

The signed Mac build `a8a7f128` ran the extension under its bundled Node v24.20.0. It streamed an 89-byte file through 13 transform chunks, streamed the same bytes over local HTTP, and received the exact bytes back from a local TCP echo server. Aborting a second HTTP request produced `AbortError` and closed the local response. WebAssembly returned 42. [Six visible results](images/node-runtime-six-results.png) · [Recorded values](evidence/scene.json)

The extension launched a direct subprocess using the same bundled Node executable. The recorder matched both processes by PID and birth time and verified their shared process group. After **Back to Search**, both original processes exited. This run covers local streaming, cancellation and subprocess lifetime. External services, WebSocket, TLS, UDP and resource-limit enforcement have separate evidence requirements. [Installed session](evidence/session.json)

Both extensions shared one private installation. The app quit normally, both focus checks reported zero focused windows, and all 191 observed processes exited. The temporary app and its 1,383-entry profile were removed. [Cleanup](evidence/cleanup.json)
