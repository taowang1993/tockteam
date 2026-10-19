# Clipboard Isolation Source Checkpoint

Source: e8a7677571dbdc94a3b8fd609717373c13455b99. Beads: `tockteam-qwzg.8.32.1` remains in progress beneath `.8.32`. The full 37-group implementation, requirement audit, native/Desktop/installed and human gates remain open.

Optional file content reads and raster/PDF decoding now run in a fixed short-lived process using the existing pinned Node runtime and first-party native module. Desktop retains the canonical file/text/HTML/privacy receipt and exclusive publication authority. The worker returns a strict versioned TIFF-or-none frame. No dependency, runtime, helper application, renderer authority or plugin loop was added.

The two native receipt reservations remain held through preparation and publication/discard. Cancellation polls the original action and captured Paste target. Success, optional fallback and ordinary failure wait for whole-group retirement; failed retirement retains the exact process plus receipt and blocks replacement. Shutdown tracks pending base preparation, retries failed worker cleanup, prevents repeated Quit from bypassing it, and routes the proof emergency timer through the same gate. There is no fixed shutdown deadline.

Six confirmed P2 findings were fixed during this work. Each item gives impact, path and verification status:

1. **P2 — Keep unrelated parent environment out of the image worker.** The initial worker inherited unrelated parent environment values. It now receives only home/temp/locale values and disables the Node compile cache. Path: `src/user-raycast-clipboard-preparer.ts`. Fixed; intended environment RED followed by GREEN.
2. **P2 — Recheck the original action after worker retirement.** An action could become stale while process retirement awaited. The broker now rechecks after confirmed retirement and the wrapper checks again before attachment/publication. Path: `src/user-raycast-clipboard-preparer.ts`. Fixed; intended retirement RED followed by GREEN.
3. **P2 — Propagate captured Paste target cancellation into preparation.** Checking only the outer owner delayed recognition of a retired target until worker completion. Isolated preparation now receives the original external target or own-document guard plus Paste expiry. Path: `src/user-raycast-paste.ts`. Fixed; two intended target-guard RED cases followed by GREEN.
4. **P2 — Track base preparation before shutdown can finish.** The native base receipt could still be pending before a child entered broker custody. The complete wrapper operation is registered synchronously, and closed-state checks force disposal before that operation settles. Path: `src/user-raycast-mac-clipboard.ts`. Fixed; four shutdown RED cases followed by GREEN; independently reviewed.
5. **P2 — Retain Main ownership when worker retirement fails during quit.** Secure quit logged cleanup failure and continued exiting. It now retries the clipboard cleanup gate, and repeated before-quit requests remain prevented until the gate is ready. Path: `src/main.ts`. Fixed; actual Main fake-app and real private-worker retry checks; independently reviewed.
6. **P2 — Apply the same cleanup gate to the proof emergency exit.** The focus-proof disconnect timer called app.exit directly. Its actual timer callback now awaits clipboard worker retirement before exiting. Path: `src/main.ts`. Fixed; actual AST timer callback RED/GREEN and independent verification.

Independent review confirmed the last three lifecycle findings and found no remaining source findings after the fixes. The withdrawn stderr claim is not counted. All three review references were applied. The 63/63 and 18/18 independent runs preceded the final exact-magic comparison; the reviewer confirmed that last line by inspection, and the parent then ran the 32-test boundary selection and fresh 126-test focused suite. The last line was not independently executed.

Fresh verification (these selections overlap):

- `raycast-clipboard-isolation-final-focused2-20261019`: 126/126, exit 0. Exact command, manifest and log hashes are in the JSON proof.
- `raycast-clipboard-isolation-final-broader-20261019`: 66/66, exit 0. Exact command, manifest and log hashes are in the JSON proof.
- `raycast-clipboard-gate-native-20261019`: 26/26, exit 0. Exact command, manifest and log hashes are in the JSON proof.
- `raycast-clipboard-proof-exit-green-20261019`: 25/25, exit 0. Exact command, manifest and log hashes are in the JSON proof.
- `raycast-clipboard-isolation-quit-independent-20261019`: 63/63, exit 0. Exact command, manifest and log hashes are in the JSON proof.
- `clipboard-isolation-emergency-independent20261019`: 18/18, exit 0. Exact command, manifest and log hashes are in the JSON proof.
- `.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-clipboard-isolation-final-types-20261019 node_modules/typescript/bin/tsc --noEmit`: exit 0.
- `.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-clipboard-frame-graphs-20261019 /tmp/tockteam-raycast-clipboard-worker-graphs-canonical-20261019.mjs`: write:false; esbuild service stopped; Main adds only the first-party preparer input and no external dependency. Graph input hashes match current source.
- Canonical magic uses exact binary comparison; the high-bit header RED/GREEN rejects bytes that ASCII decoding would otherwise mask. This is protocol-contract tightening in addition to the six material findings. Exact current fixture proof is in `canonicalMagic`.
- Private universal arm64/x86_64 compile; plain-Node publication refusal; canonical Unicode path/privacy parity; immutable one-shot attachment; extensionless GIF/PDF worker results; unsupported/missing file fallback; real descendant retirement; malformed/oversized output; base/worker cancellation and shutdown races. The native CPU probe ended with SIGXCPU. No clipboard, focus, input, GUI, account or Keychain effect was exercised.
- 66 named receipts, 844 reported process identities and 1688 PID/group checks all returned ESRCH. Private fixture tests also assert their own removal and cleanup.

Open limits: Foundation file-URL construction preserves existing directory metadata inference in the native async base operation. It is not forcibly cancellable. An exploratory initializer change would have altered directory URL bytes; it and its proposed invariance test were reverted. [Apple documents this metadata lookup](https://developer.apple.com/documentation/foundation/nsurl/fileurl(withpath:)?language=objc).

The 2,000ms preparation timer is followed by process retirement and is not a strict caller deadline. CPU soft/hard limits are 2s/3s and core dumps are disabled before decode; [the public setrlimit contract](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man2/setrlimit.2.html) does not provide a hard resident-memory or kernel-I/O cancellation guarantee. Output is 32MiB plus a 12-byte frame, diagnostics are counted/discarded at 64KiB, and V8 heap flags do not cap native decoder allocations. Worker/Main buffers and immutable attached data can coexist. Controlled quit can wait indefinitely rather than abandon a worker. The broker does not guarantee that every successful native Paste receipt has drained before exit; the later readiness/currentness/finally path still owns that receipt.

Private file-only worker preparations measured 24.03ms for a missing file and 30.32ms for an undecodable file, including retirement in one run. These show startup cost for ordinary files, not a product latency guarantee. Content recognition and directory URL behavior were preserved.

Actual Electron loading, native clipboard/focus/input fidelity, memory and metadata-I/O failure boundaries, the installed matrix and human acceptance remain unverified. Product build, stage, installation, screenshots, third-party extension execution and push were not performed. The installed app is unchanged; restart Electron after a later verified build/install.

Ledger refresh: 441 -> 449 matching pins; 426 unchanged, 15 refreshed, 8 new. The same 37 requirement IDs and all incomplete goal/audit flags are preserved.

Proof: `/Users/taowang/projects/tockteam/.beads/reports/2026-10-19-raycast-clipboard-isolation.json`.
