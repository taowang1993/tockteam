# Date Controls in the Signed Mac App

The signed `c709d381` app ran the first-party **Packaged Date Proof** command from a temporary profile. The closed **When Date Expression** control exposed the selected date and time in Chromium’s accessibility tree. Typing a letter started a new draft, and Escape restored the selected date. [App result](evidence/app-result.json)

The command received four callbacks for the timed expression, all-day calendar selection, **Tomorrow** and **No Date**. **Cancel** left the count at two. The calendar distinguished the keyboard cursor from the selected date. Back to Search stopped the worker. [Date expression](images/packaged-date-expression.png) · [Calendar](images/packaged-date-calendar.png) · [Pick a Date](images/packaged-pick-date-suggestions.png)

The app quit normally and reported zero focused windows before and after the check. All 83 observed processes retired, the temporary profile was removed and the package still matched its seal. The three screenshots use an emulated 1512 × 949 dark renderer viewport at 2× scale. [Process receipt](evidence/supervisor.json) · [Cleanup](evidence/final-retirement.json)

macOS temporarily routed `tockteam://` and `tocktutor://` to the private package. The outer wrapper exited 1 when it detected the change. Removing the private registration restored both previous handlers. A read after profile removal matched both original identities. System command-link delivery, physical keyboard use and spoken VoiceOver remain open. [Handler comparison](evidence/handler-comparison.json) · [Restoration](evidence/registration-cleanup.json)
