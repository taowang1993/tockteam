# Artwork Warning Recovery

1. **Medium. One recovered image could hide a warning for another image that was still unavailable.** When the Action icon recovered on an appearance change, the signed renderer cleared the shared alert even though the Detail image still showed its placeholder. The fix checks the other mounted artwork before removing the alert and keeps the warning until the remaining image recovers. The focused test covers both recovery orders in the shared renderer. [Regression Before the Fix](evidence/before.tap) · [Regression After the Fix](evidence/after.tap)

The fix is in 1bcea8cf. All 282 tests from 19 focused files passed. The browser compilation used the launcher entry point. Headless Chromium reproduced the old outcome with the signed renderer. The new bundle kept the Detail message and the focused Action, then cleared the message after the Detail image recovered. [Focused Suite](evidence/focused.tap) · [Chromium Proof](evidence/chromium.json) · [Screenshot](evidence/recovered-action-warning.png)

The fix still needs a signed Mac package and installed verification. The existing signed package remains the baseline for the previously recorded Mac and iPad checks.
