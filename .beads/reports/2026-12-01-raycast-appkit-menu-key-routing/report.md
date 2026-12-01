# AppKit Menu Key Routing

The d9fd4fd5 menu construction, key mapping and row reconciliation were compiled into a background-only AppKit fixture on macOS 26.6.2. All 38 checks passed. Thirteen special keys, including Backspace and Forward Delete, reached their intended rows. Command–K, Option–Command–K and a submenu shortcut each reached the expected target once. [AppKit Results](evidence/appkit-key-results.json)

The native menu objects exposed the expected title, subtitle, tooltip, separator and disabled rows. Reconciliation retained the primary row, changed its generation and revoked the removed alternate. Unmodified input and a busy menu produced zero action calls. [Fixture and Tool Receipts](proof.json)

The first run matched the keys without dispatching actions because the fixture lacked an NSApplication. The corrected run used a background-only AppKit context and a local action recorder. Both executable copies and the empty compiler cache were removed. [First Run](evidence/without-appkit-dispatch.json) · [AppKit Key Equivalents](https://developer.apple.com/documentation/appkit/nsmenuitem/keyequivalent)

An October run recorded 15 locally generated key cases in an older Electron build. The current fixture records the menu model and targets from d9fd4fd5, including the replacement row generation. Live status-item tracking, physical input and VoiceOver acceptance remain open. [October AppKit Results](../2026-10-26-raycast-native-menu/native.json)
