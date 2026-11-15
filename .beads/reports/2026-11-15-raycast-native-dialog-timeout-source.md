# Native File Dialog Timeout Verification Source

The existing owned verifier can now observe the original AppKit file sheet during a real 60-second timeout. This is verifier source and compilation evidence. No app or native dialog was launched and the observer was not loaded. Product compatibility code and the completed manual selection/cancel/quit evidence are unchanged.

Source commits are 3b7da3fb (read-only observer) and a299324e1fe693363dec5b428abf079b411af06a (timeout flow and preparation). The unchanged check-files fixture keeps its existing digest. The timeout path never submits its faulty success handlers or chooses files. It requires an empty baseline, the same visible attached file sheet with exact flags, the actual timeout message, dismissal and detachment of that original panel, original command-child retirement, observer release, and a normal quit of the owned app.

App-window-list membership is labeled parentListedInAppWindows; it does not prove owner liveness or deallocation. Electron ownerDestroyed is separate. Key-window facts do not establish focused-control or VoiceOver behavior. Interrupted cleanup admits only the original observer release while keeping SecurityAgent, deadline, owner, process, listener and file-pin checks.

## Verification

The final focused runs passed 62/62 checks (54 observer/preparation/negative-flow checks plus 8 launch/CLI checks), and TypeScript no-emit and whitespace checks passed. An earlier broader run passed 142/142 before the last interruption/preparation changes; the final focused runs cover those changes. Tests simulate Electron/AppKit replies or use inert files. They do not establish native runtime acceptance.

The existing builder compiled the first-party observer once into a fresh private folder: 96680 bytes, SHA-256 d517d378577e94f5bb0438eaab9b5d8a4ca9dfe49d946ca141b9d9b04d7c32fe, source SHA-256 57df1baa072d27a467ef93f486f1d19f8d4780163095843642dcf19199201e04. The compiler group retired. The module was not loaded. Raw RED/GREEN receipts, the compile result and its committed-source binding are under /Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8. The JSON beside this report records commands, actual terminal results and scope.

## Review Findings

Five confirmed verifier or test-fixture findings were corrected before an app launch; 0 unresolved findings remain after the independent review using all three review references.

1. **P2 — Interruption blocked explicit observer release.** The actual Main path rejected an aborted signal and the recorded interruption before cleanup. Release now uses a fresh cleanup signal and skips only the interruption refusal for the exact read-only release operation. Actual extracted Main/inspection regressions retain the SecurityAgent refusal and reject other operations. Fixed and verified.
2. **P2 — Failed-arm cleanup could adopt a different lease ID.** Parsing its release reply overwrote the original ID. Recovery now records IDs only for arm replies. The mismatch regression failed before the change and passes afterward. Fixed and verified.
3. **P2 — Prepared bindings rejected the new timeout mode.** The six-field manual schema rejected the new observer pair. A strict optional timeout-only variant now validates every observer pin and identity field; 35 preparation checks preserve the old manual schema and reject malformed or changed bindings. Fixed and verified.
4. **P2 — Observer reads had no read-time byte cap.** A size preflight preceded readFileSync. The reader now allocates only the pinned size plus one byte and bounds every descriptor read. The bounded-reader regression failed before the change and passes afterward. Fixed and verified.
5. **P2 — A legacy checkpoint test selected the new nested block.** Its substring search extracted an asynchronous timeout block as plain script. The test now selects the exact indentation and checks all four actual manual/timeout metadata checkpoints. Fixed and verified without changing comparison requirements.

## Acceptance Still Open

The next step is fresh file-only preparation, then an immediately approved foreground launch on the iPad. Native timeout, owner-close/replacement and remaining focus/accessibility evidence stay unverified until executed. Beads tockteam-qwzg.8.3.11.8 remains in progress; its native parent and the full 37-group, 131-clause, three-exclusion, six-control task remain incomplete. No source receipt promotes a native clause or a family to accepted.
