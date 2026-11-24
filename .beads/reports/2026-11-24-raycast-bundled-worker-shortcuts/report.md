# Keyboard Shortcuts in the Bundled Extensions

Google Translate, Kaomoji Search, and Can I Use each exposed the same six keyboard shortcuts when their shipped workers started on macOS. All three returned the original keys and modifiers. Their shortcut objects, modifier arrays, and individual properties were writable. [Observed property values](evidence/shortcut-properties.json)

| Shortcut | Keys |
| --- | --- |
| Copy | ⌘C |
| Move Up | ⌘⇧↑ |
| Move Down | ⌘⇧↓ |
| New | ⌘N |
| Pin | ⌘⇧P |
| Remove All | ⌘⇧Backspace |

The normal extension manager admitted and started all three workers from signed build `0a3fbf12` using its bundled Node. Each rendered a command view and its workspace was removed after close. A second launch of each original worker inspected the six values during initialization, then let it continue to its ready view and exit normally. The inspector used a local in-process session. It observed the property descriptors without writing to them. [Command views and worker identities](evidence/command-starts.json)

The release archive and its unpacked workers matched the build outputs. macOS verified the app signature. REA 4.1.0 returned a schema error for both the worker folder and the app archive. The package digests and the live Node readbacks supply the evidence here. An initial runtime check timed out before it recorded a value. The corrected check used the supervisor’s actual workspace. [Run results](proof.json)

This check covers the state seen by running bundled extensions. Physical shortcut delivery and spoken VoiceOver feedback remain separate acceptance work.
