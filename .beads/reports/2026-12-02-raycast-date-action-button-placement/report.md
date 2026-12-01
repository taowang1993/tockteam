# Date Suggestions Leave Picker Buttons Reachable

In the signed 29422c83 renderer at 750 × 475, typing the misspelled expression in Actions placed the **No Matching Dates** popup across **Apply Date**, **Clear Date**, and **Cancel**. Browser hit testing located the popup at the center of every button. The pointer click failed to return focus to the date action. [Before](evidence/signed-baseline.json)

The date picker now measures the space above its buttons before placing suggestions or Calendar. In the rebuilt renderer all three button positions reached their targets. **Cancel** closed the picker, kept Actions open, restored focus, and sent no callback. **All Day** could be toggled while suggestions were open. Calendar also left **Cancel** reachable. Selecting the corrected **10:00 AM** suggestion sent one exact timed value to the packaged first-party worker. [After](evidence/source-fixed.json) · [Screenshot](evidence/action-timed-suggestion.png)

An initial test fixture exposed only one action, so it skipped the Actions panel by design. The next attempt stopped before saving measurements. The corrected comparison saved the original failure and passing run. Both browser runs closed their workers, retired all observed processes, and removed their isolated profiles. [Verification Details](proof.json)

All 117 related cases and TypeScript passed. The first TypeScript run lacked a tracked fixture in the private copy. Adding that exact file resolved it. An independent review applied the simplification, security and performance references and found no material issues.

The browser comparison used the production launcher renderer entry, signed stylesheet and original packaged worker with a simulated preload connection. The signed 29422c83 installation predates this change. The previous timed iPad result carries forward. The fix still needs a signed build and the remaining native Calendar and physical-key checks.
