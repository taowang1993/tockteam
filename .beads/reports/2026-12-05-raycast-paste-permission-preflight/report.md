# Mac Paste Permission Preflight

A background process ran the exact Paste permission predicate from e52fc640. On macOS 26.6.2, Accessibility trust and Core Graphics event-posting permission both returned false. The ad hoc signed probe imports only the two permission checks for these operations. The original job exited normally and its executable was removed. [Native Result](evidence/native-paste-permission.json) [Apple Core Graphics Documentation](https://developer.apple.com/documentation/coregraphics/cgpreflightposteventaccess%28%29)

The production Paste controller received that result through an in-memory adapter. It returned “macOS Accessibility permission is required for Paste” before preparing clipboard data. The canceled control stopped before requesting a target. The allowed control completed the simulated Paste sequence. The run opened no launcher, accessed no clipboard and sent no input events. [Controller Result](evidence/paste-orchestration.json) [Cleanup Receipt](evidence/retirement.json)

Clause 81 now includes this permission refusal. The current signed app still needs a live Paste into the owned receiver and a readback of that fixture. The original November 19 native result remains scoped to its tested build.
