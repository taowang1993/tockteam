# Detail Metadata Colors in Light and Dark Appearances

In the signed TockLauncher renderer at `bf68cb1b`, the same extension command displayed a red **Artwork Tag** in light mode and a blue tag in dark mode. The **Colored Label** stayed red. Both standalone Detail and the selected List row updated when the launcher delivered an appearance change.

| Detail view | Light appearance | Dark appearance |
| --- | --- | --- |
| Standalone | [Red tag](captures/standalone-light.png) | [Blue tag](captures/standalone-dark.png) |
| Selected List row | [Red tag](captures/selected-light.png) | [Blue tag](captures/selected-dark.png) |

Both views displayed two decoded, blue-tinted star icons at 16 × 16 CSS pixels. The tag background used the tag color at 16% opacity. Independent measurements of the screenshot pixels confirmed the text and background colors in all four captures. [Renderer observations](evidence/signed-renderer.json) · [Painted colors](evidence/painted-colors.json)

The first-party command ran in the signed extension worker. Headless Chromium loaded the JavaScript, CSS and HTML from the signed Mac archive at an emulated 1512 × 949 CSS pixels and 2× scale. A controlled bridge delivered the appearance changes. The worker retired and the private browser profile was removed. Native macOS appearance delivery and spoken VoiceOver remain open. [Package identity](evidence/signed-package.json) · [Process cleanup](evidence/processes.json)

A November 17 signed Desktop run had already shown the same label and tag in dark mode. That original observation is now attached to clause 21. Across 131 clauses, 95 have recorded desktop observations and 88 have installed observations. The tracker still lists 18 unfinished items across 11 families. [Earlier Desktop check](evidence/earlier-desktop.json)

The first attempt stopped at the worker’s 15-second readiness deadline. All eight observed processes exited, and a separate check removed the private profile. The same worker command became ready in 838 milliseconds in isolation. The unchanged renderer check then passed under its normal deadline. The cause of the first timeout remains undetermined. [First attempt](evidence/attempt-1.json) · [First cleanup](evidence/attempt-1-cleanup.json) · [Worker startup](evidence/command-readiness.json)
