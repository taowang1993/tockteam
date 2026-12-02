# Signed Mac Date Picker Build

The date picker fix at e52fc640 is in a private ad hoc-signed Mac build. Two launcher builds matched. All 3,896 archive files passed readback, and macOS verified the complete bundle signature. The earlier signed build was preserved. [Signed Package](evidence/signed-date-package.json)

Chromium used the exact signed renderer and its packaged worker. The three date button positions stayed clear of suggestions, **Cancel** restored focus, and selecting **10:00 AM** returned one timed choice. The screenshot matched the source verification byte for byte. [Result](evidence/signed-date-replay.json) · [Screenshot](evidence/action-timed-suggestion.png)

The first build comparison stopped on dependency path labels. Two canonical rebuilds matched after the path check was corrected. The first signed browser attempt timed out before opening Chromium. The retry verified Node 24.20.0 and completed. Both attempts retired their observed processes and removed their private profiles and temporary data.

The live iPad timed choice remains recorded. The remaining native keyboard and Calendar checks, coordinated release checks, and distribution signing stay open. [Verification Details](signed-build-proof.json)
