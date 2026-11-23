# Root Search During Input Method Composition

TockLauncher now sends the committed search text to providers and installed extension fallbacks. While the input method composes a character, its draft stays visible in the search field. A click on an existing fallback receives the previous committed query with its exact spacing. Ordinary edits can still refresh an unchanged query.

The table shows every query from each stage of a Chromium input-method session. The test opened the signed launcher's own HTML and stylesheet with a controlled provider. The candidate substituted the production-format renderer from `af061d44`. Rebuilding the baseline reproduced the signed renderer byte for byte.

| Step | Signed 39ccba43 | Corrected Renderer |
| --- | --- | --- |
| Compose and cancel | ni, (empty) | No search |
| Compose and commit 你 | ni, 你, 你 | 你 |
| Type x | 你x | 你x |
| Refresh the same text | 你x | 你x |

All 145 related tests passed using the committed source. TypeScript checked 1,636 project files with zero diagnostics. Earlier results preserve both the original draft being sent and a first fix that suppressed ordinary same-value refresh requests. The existing launcher already protected Return during composition. Chromium generated the composition sequences through its input-method testing interface. It marked the start and update events as trusted and both end events as untrusted. Two earlier test attempts are included in the evidence. The first used incomplete provider settings and the second expected every end event to be trusted. Each stopped all five observed processes. Physical Mac keyboard and VoiceOver checks remain open. The latest signed app is still 39ccba43.

[Machine-readable results and evidence](./proof.json)
