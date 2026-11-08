# Packaged Collection Selection Fill

The original Default Dark package painted selected rows 63 and 79 with the same `[27,27,27,255]` fill as their neighbors. The built-in palette omits the skin layer used by the old background utility. The collection renderer now takes its fallback from the same system colors as the date picker and retains the named-skin color when present. [Original Viewport Evidence](../launcher-packaged-collection-viewport/report.md)

The private signed **ed740fa5** Launcher rendered the selected background as `color(srgb 0.219294 0.219294 0.219294)` and the neighboring background as `rgba(0, 0, 0, 0)` at all eight checks. All three original `3024 × 1898` captures show the selected fill and have distinct selected and neighboring pixels. Row 79 returned at the exact 195 px scroll offset. The same run passed the callback failure, pending retry, recovery and later failure. [App Receipt](evidence/app.json) · [Pixel Samples](evidence/pixels.json) · [Initial Capture](captures/packaged-collection-viewport.png) · [Mounted Back Capture](captures/packaged-collection-mounted-back.png) · [Recovered Capture](captures/packaged-collection-recovered.png)

The package comparison found changes only in the Launcher JavaScript, source map and stylesheet. Main, the native addon and runtime inputs matched the prior private package. The focused regression failed before the fix and passed after it. All 108 focused checks and TypeScript passed. [Focused Checks](evidence/focused-checks.json) · [Package Comparison](evidence/package-static.json) · [Signature Receipt](evidence/package-signing.json)

The first signed run timed out when rapid selection callbacks repeatedly replaced the row action. The visual rerun used fixture projections to await each keyboard selection. The rapid-key regression has its own tracked issue. [First App Attempt](evidence/first-app.json)

The inactive app, extension child and supervisor stopped. The protected inventory matched all 15,837 entries. Installed and human acceptance remain separate gates. [Supervisor Receipt](evidence/supervisor.json) · [Retirement](evidence/retirement.json)
