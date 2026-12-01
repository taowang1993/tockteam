# Automatic Dark Assets for Raycast Extensions

TockLauncher now uses an optional @dark sibling for a bundled image in dark appearance. Explicit appearance pairs keep their declared image. The same rule applies to local fallback artwork and confirmation icons. Absent siblings share the base asset’s resource entry. Existing path confinement and image limits apply to both files.

A first-party Grid command failed before the change and passed afterward. A separate test caught duplicate image work when the optional file was absent. Both regressions, 200 focused and related cases, and TypeScript passed.

Headless Chromium opened the Tag Picker with a newly built worker and launcher renderer. The automatic icon changed in the selected tag and row in a light → dark → light sequence. The explicit icon, focus and both selections stayed in place. All 7 observed processes retired. Two earlier attempts waited for artwork inside the Remove button. The corrected locator uses the surrounding tag. The original runs stopped and cleaned up.

The source change is at 30833faa. A signed macOS package and live installed verification for this change remain open.

[Light capture](light.png) · [Dark capture](dark.png) · [Proof](proof.json)
