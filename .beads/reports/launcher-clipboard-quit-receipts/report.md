# Clipboard Receipt Disposal on Quit

Two confirmed findings shared the same ownership gap. The prior broker tracked Clipboard preparation until the native receipt was returned to the caller.

1. **P2. Quit could finish during Paste activation.** The external Paste action still held the prepared content and its captured target while it waited for the target to become ready. The shutdown gate resolved before either receipt was discarded. **96e4a77f** keeps the whole action in the gate and refuses publication after closing begins.
2. **P2. Copy could publish after the broker started closing.** When quit began just after preparation, the Copy adapter still relied on the original action's currentness. **96e4a77f** combines that check with broker currentness and discards the exact prepared receipt before quit can proceed.

The two regressions failed against the prior adapters. On the fixed source the real Main adapter bindings used a fake native bridge. Paste held quit open through the readiness wait, then discarded content and target before the gate resolved. Copy discarded the prepared receipt before the gate resolved. Neither test invoked the pasteboard. The exact focused verification command runs from `/Users/taowang/projects/tockteam`.

```sh
.stage/node-runtime/bin/node --test --test-name-pattern='quit waits for an acquired Paste receipt|quit discards a prepared Copy receipt' tests/user-raycast-clipboard-preparation-shutdown.test.ts
```

The first broad run recorded **18 failures** after earlier Finder work left the proof-mode binding out of the shared fixture. **71273ba4** supplied the binding in the fixture and generated proof. The final **122 checks** passed, including first-party command children, private native preparation and shutdown tests. TypeScript passed. The owned compiler reproduced signed **625c1b61** byte for byte and compiled the two source changes into a new Main candidate. Its original compiler handle retired. [Before the Fix](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-clipboard-quit-receipts.noindex-YNhhIr/baseline/regressions-red.tap) · [First Broad Run](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-clipboard-quit-receipts.noindex-YNhhIr/verification.tap) · [Passing Run](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-clipboard-quit-receipts.noindex-YNhhIr/verification-replay.tap) · [Verification Commands and Receipts](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-clipboard-quit-receipts.noindex-YNhhIr/source-verification.json) · [Main Package Input](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-clipboard-quit-main-only.noindex-V8nK2x/clipboard-build/package-input-clipboard.json)

Clauses **41** and **78** carry this source evidence. Live macOS pasteboard, installed and hands-on acceptance remain open. The compiled Main can be included in the next compatible signing batch. [Current Clause Ledger](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-clipboard-quit-receipts.noindex-YNhhIr/current-clause-reconciliation-with-clipboard-quit.json)
