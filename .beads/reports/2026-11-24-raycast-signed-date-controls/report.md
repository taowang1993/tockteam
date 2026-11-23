# Date Controls in the Signed Mac App

TockLauncher at `a8a7f128` ran the first-party **Packaged Date Proof** command from a private extension profile. The expression list, calendar and action picker all opened below their controls. Typing focus stayed in the expression field. [Mac check](evidence/date-controls.json)

| Control | Distance from control to popup | Capture |
| --- | ---: | --- |
| When Date Expression | 13 CSS pixels | [Typed expression](images/packaged-date-expression.png) |
| Show Calendar for When | 14 CSS pixels | [Calendar](images/packaged-date-calendar.png) |
| Date and Time Date Expression | 13 CSS pixels | [Action picker](images/packaged-pick-date-suggestions.png) |

The extension received four callbacks. Submitting **tomorrow at 10am** returned a timed date, and selecting a calendar day returned an all-day date. **Cancel** kept the count at two. **Tomorrow** and **No Date** each added one callback. Returning to search stopped the extension. [Callback results](evidence/date-controls.json)

The signed application ran directly from its private package. Its temporary extension profile was removed after normal quit. Both focus observations recorded zero focused app windows. The two process monitors recorded 100 distinct processes, all retired. The signed bundle matched its original seal. [Process record](evidence/terminal.json) · [Cleanup](evidence/cleanup.json)

The app window measured 1280 × 840 on the main display. The three renderer captures use an emulated 1512 × 949 viewport at 2× scale, dark appearance and the default palette. The earlier 750 × 475 browser comparison covers the narrower launcher, live date-range changes and calendar feedback. Physical keyboard use, spoken VoiceOver and the macOS date popover remain open.
