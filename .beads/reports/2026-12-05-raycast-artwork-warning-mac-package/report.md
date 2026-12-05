# Mac Package for the Artwork Warning Fix

The local arm64 Mac package includes the artwork warning fix from 1bcea8cf. Two builds produced the same 208 outputs and TypeScript passed. Offline DSH staging reproduced the earlier 292,382-entry inventory. The package matched 150 output files, including the signed helper and the rebased notice inventory. All 51 notice files matched. [Build](evidence/build.json) · [Type Check](evidence/types.json) · [Stage and Package Comparison](evidence/continuity.json)

The ad-hoc signature and all 3,896 archive members passed verification. Chromium loaded the exact signed renderer and confirmed that it kept the visible Detail warning after the Action icon recovered. The second browser check passed all 21 artwork samples. [Signature](evidence/signed-package.json) · [Warning Comparison](evidence/warning-browser.json) · [Fallback Pixels](evidence/pixels.json) · [Screenshot](evidence/recovered-action-warning.png)

The package is ready for controlled Mac acceptance. The 282 focused source tests cover the same change. The full installed run, physical Mac and iPad checks, Developer ID signing and notarization remain open. [Focused Source Evidence](../2026-12-05-raycast-artwork-warning-recovery/report.md)
