# Date Controls in Default Light and Jade

Both appearances passed in the signed Mac build at `151a39e3`. Each session used a fresh private profile and the exact approved first-party date fixture. The current signed app's Launcher script, source map, and styles matched the earlier dark-mode build byte for byte. [Renderer Match](evidence/renderer-match.json) · [Earlier Dark Proof](../launcher-packaged-date-highlights/report.md)

Both calendars showed a filled selected day and a separate two-pixel outline around the keyboard cursor. The three popup backgrounds and all selection fills were opaque. The color measurements use the largest difference between corresponding red, green, or blue channels on a 0–255 scale.

| Appearance | Selection Fill Difference | Calendar Outline Difference |
| --- | ---: | ---: |
| Default Light | 41 | 216 |
| Jade Light | 48 | 225 |

Chromium's accessibility tree linked the focused combobox to the active option or grid cell. After Right Arrow, November 9 stayed selected while the active descendant moved to November 10. In **Pick a Date**, Down Arrow moved the active descendant from **No Date** to **Now** while **No Date** stayed selected. Up Arrow moved the cursor back. The expression suggestion was active and unselected before Enter. [Default Light Receipt](evidence/default-light-app.json) · [Jade Light Receipt](evidence/jade-light-app.json)

Both sessions submitted a timed date at 10:00 and a separate **All Day** date. **Cancel** preserved the callback count, and **Tomorrow** and **No Date** delivered their expected values. **Back to Search** retired the only command child in each session. Both apps and supervisors exited normally, and all 15,453 protected files matched in each run. The four isolated proof roots were removed. All 174 focused checks and TypeScript passed. [Verification](evidence/verification.json) · [Retirement](evidence/retirement.json)

The six original captures used a 1512 × 949 CSS viewport at 2× scale. The measured controls are the Launcher popups in Chromium. macOS VoiceOver announcements and the system date popover remain open.

| Appearance | Expression | Calendar | Pick a Date |
| --- | --- | --- | --- |
| Default Light | [Capture](captures/default-light/packaged-date-expression.png) | [Capture](captures/default-light/packaged-date-calendar.png) | [Capture](captures/default-light/packaged-pick-date-suggestions.png) |
| Jade Light | [Capture](captures/jade-light/packaged-date-expression.png) | [Capture](captures/jade-light/packaged-date-calendar.png) | [Capture](captures/jade-light/packaged-pick-date-suggestions.png) |
