# Keyboard Focus in Form Notifications

One confirmed finding.

1. **P2 — Fixed.** A visible notification lived outside the Form’s Tab loop in `src/user-raycast-renderer.ts`. Tab from the last Form control returned to the first field before it could reach either notification action. The Form now includes eligible notification buttons in its Tab order. Arrow keys still navigate the fields. The original wrap resumes after the notification closes.

The focused regression failed before the fix. Afterward all 193 related tests and TypeScript passed. In headless Chromium, Tab reached **Record Primary**, Enter activated it, and the next Tab and Enter activated **Record Secondary** once. Shift+Tab reached **Dismiss Notification** and the original Form wrap resumed after the notification closed. The command-mode capture shows the primary button’s focus ring at a 1512 × 949 viewport and 2× device scale. [Source tests](evidence/focused.tap) · [Browser result](evidence/browser-result.json) · [Focused button](images/notification-keyboard-focus.png)

The newer renderer needs a signed Mac copy for the iPad check. The existing signed station is based on the earlier renderer. Physical keyboard input and spoken VoiceOver remain open.
