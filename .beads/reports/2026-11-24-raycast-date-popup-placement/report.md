# Date Suggestions and Calendar Placement

The date field stays visible when its suggestions or calendar open. Narrowing the allowed dates while the list is open now moves the shorter list beside the field and keeps typing focus.

## Fixed Issues

1. **Medium.** At the launcher's default 750 × 475 size, nine suggestions and the calendar could cover the date field. The date renderer now uses the Form picker’s placement calculation. It measures the popup after rendering and gives it a scrollable area on the side with room. In Chromium the suggestions and calendar each stayed four CSS pixels from the field. [Default-size comparison](evidence/after.json)
2. **Medium.** When an extension narrowed the allowed dates, two results remained 226 CSS pixels above their field. The date renderer now repositions them after a Form patch. The results moved below the field, retained focus, and fit with a four-pixel gap. [Before](images/before-live-range.png) · [After](images/after-live-range.png)
3. **Low.** A keyboard selection outside the allowed range made the calendar’s feedback extend 28 CSS pixels beyond a 949-pixel viewport. The calendar now recalculates placement when feedback appears or clears. Arrow Right returned to the allowed date. Enter delivered October 20 once. [Before](images/before-feedback.png) · [After](images/after-feedback.png)

## Verification

Four regression tests failed before their respective fixes. All 147 related tests passed in the normal Mac time zone, including real extension-worker checks for Form.DatePicker and Action.PickDate. The project TypeScript check passed. Two earlier test failures exposed a missing local stylesheet dependency in the test export and a mismatch between the test process and worker time zones. Both are recorded. [Initial suite](evidence/related-initial.tap.gz) · [Passing suite](evidence/related.tap.gz) · [TypeScript](evidence/types.json)

The browser comparison rendered the production Form component and stylesheet against a fixed first-party Form, clock and callback receiver in headless Chromium. The fixture moved its outer container to test different field positions. It captured the default 750 × 475 launcher and a 1512 × 949 viewport at 2× scale, both in dark mode with the default palette. The first browser comparison verified placement but attempted a timed callback with identical midnight bounds. The final comparison used All Day for that single-day range and verified one callback. Both final sessions closed and their ten observed processes stopped. [Original measurements](evidence/before.json) · [Fixed measurements](evidence/after.json) · [First attempt](evidence/initial-browser.json)

The pinned Tinycast reference recomputes placement when the list changes and prefers to open below when it fits. In a cramped window, TockLauncher uses the existing Form picker’s scrollable placement to keep the text field visible. Physical keyboard use, spoken VoiceOver and the native macOS date popover remain open. The source and browser checks used a8a7f128. [Verification details](proof.json)
