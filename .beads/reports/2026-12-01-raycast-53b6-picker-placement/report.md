# Signed Picker Placement and Accessibility

The signed 53b6e224 renderer and packaged extension worker passed eight headless Chromium cases with 130 synthetic options per field. Dropdown and Tag Picker opened above and below their fields at 750 × 475 and 1512 × 949. Each popup stayed within the viewport, kept a four-pixel gap from its field and exposed a scrollable result list.

Chromium exposed both field and list labels, selection, active options and Tag Picker multiselect state in the accessibility tree. Escape returned each field to the closed state and kept focus there. All nine observed processes retired and the private profile was removed.

The first harness refused an ASAR pin with extra fields before creating a browser. The corrected test used the project’s pinned Playwright runner and simulated preload calls. Physical keyboard, spoken VoiceOver and native window placement remain pending. [Browser Observations](observations.json)
