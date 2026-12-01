# Escape From the Numeric Date Field

Escape from a focused numeric date field now closes its calendar and returns focus to the date text box. Holding Escape keeps the Form or Pick Date action open. A fresh press can leave the Form or cancel the action without making a date selection.

The two numeric field cases failed first. The full launcher test separately reproduced the held key leaving the Form. All three regressions and 229 related tests passed after the fixes. TypeScript passed. The initial test export lacked tracked fixture inputs. Three date storage cases failed on the system Node in the old and new source and passed with the bundled Node 24.20 run. [Source Checks](evidence/source-summary.json)

Two production renderer builds matched and both stylesheets stayed byte-identical. Chromium delivered a normal Escape to each numeric field and a repeated Escape to the restored date text box. A fresh Esc closed each remaining layer, and the packaged first-party worker received the expected calendar-day and timed callbacks on subsequent selections. The fixture supplied the preload bridge. The first worker startup timed out before Chromium opened. Both runs cleaned up, and all seven observed processes retired on the retry. [Browser Observations](evidence/browser.json) · [Verification Receipts](proof.json)

The earlier timed choice, Form edit and accepted iPad VoiceOver portion carry forward. A signed copy with this fix and live keyboard and macOS popover verification are still needed.
