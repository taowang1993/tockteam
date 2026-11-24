# Public Extension Source in the Installed Mac App

In signed TockLauncher build `a8a7f128`, **Fetch Public Source** fetched 25 files for the **Kaomoji Search** command `index`. The window showed the declared MIT license, revision `41c43994`, and SHA-256 beginning `e10cdef3`. All eight displayed fields matched the saved candidate record. [Screenshot](images/public-source-review.png) · [Exact values](evidence/public-source.json)

The review checkbox was clear and **Build Reviewed Source** was disabled. The launcher showed **No built extension selected.** No extension worker started. The app quit normally, both focus observations recorded zero focused windows, and all 236 monitored processes exited. Cleanup removed the test app and its 1,396-entry profile. [Installed session](evidence/installed-session.json) · [Cleanup](evidence/cleanup.json)

The initial check stopped before fetching source when TockLauncher added the version field to its dark-theme settings. The corrected check accepts the exact migrated settings and still rejects a changed skin, theme or version. The screenshot uses an emulated 1512 × 949 viewport at 2×. [Initial attempt](evidence/first-observation.json) · [Regression checks](evidence/theme-check.json)
