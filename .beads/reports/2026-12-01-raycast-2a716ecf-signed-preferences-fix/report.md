# Signed Mac Preferences Dialog Fix

The 2a716ecf private Mac build reproduced the original launcher renderer and built the fix twice with identical results. The source map identifies a single changed module. Both stylesheets matched. The archive readback checked all 3,896 files and confirmed that only the launcher script and its source map changed. The bundle passed deep, strict ad hoc signature verification.

Chromium loaded the exact signed launcher assets through a simulated preload bridge. The replacement dialog remained open and focused after the earlier close event. A genuine close dismissed its own token and returned focus to search.

The first packaging attempt stopped before copying the app because the stylesheet check assumed explicit source paths. The corrected comparison covered wildcard inputs and passed. All twelve observed processes in the successful build and browser runs retired, with both private runtime directories removed.

The signed candidate is ready for the coordinated installed checks. It remains a private ad hoc build. Live macOS and human acceptance and normal release signing remain open. [Signed Package Evidence](proof.json)
