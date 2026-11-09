# Shared Symbols on Signed AppKit Status Buttons

November 10, 2026. Tracking item `tockteam-qwzg.8.13.8.1.9.12` remains in progress.

## Signed Source-View Comparison

The offscreen fixture qualified reuse of the original system symbol across 64 buttons. All 240 pixel and layout checks matched and the paired median drawing time fell 4.74 ms. [Offscreen Comparison](../launcher-saved-menu-symbol-reuse/report.md)

The parity-only fixture used the private signed arm64 build at `f1d14a12898cd212ccaf977ff17fa57a7afbf575`. It used the same first-party native status-item path in both arms. Each arm had two cold items and only one arm lived at a time. The fresh arm received separate original images. The shared arm received the same unmodified system image object within its batch. The probe drew each attached `NSStatusBarButton` source view into an owned bitmap at 1× and 2× in Aqua and Dark Aqua. It read back the source geometry, icon identity and highlight state. It restored and verified the original image, highlight and appearance after each item. The app stayed inactive and the fixture recorded no user input or global screen capture.

All **24 of 24** fresh-versus-shared comparisons matched. All eight icon-removal controls changed pixels and all eight light-versus-dark comparisons changed pixels. The highlight flag changed on every requested transition, while **zero of eight** highlight controls changed the source bitmap. The view was attached to an AppKit window that reported visible in all captures. The capture boundary ends at the source view. The test leaves the displayed menu bar replica and actual menu tracking unverified.

## Timing Decision

The initial combined parity and timing attempt recorded 150 host readings. It peaked at 9.27 GiB, below its 10.4 GiB gate, and stopped before app launch. The separate parity-only run limited live items to two, with no timing path, and used an 8 GiB host minimum. It started at 9.35–9.37 GiB on the host. Its three app readings were 6.05, 6.15 and 5.70 GiB against a 5.25 GiB start minimum and a 4 GiB runtime floor. [Combined Host Admission](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-live-shared-symbol.noindex-Si1pWo/host-admission.json) · [Parity Host Admission](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-live-symbol-pixels.noindex-IIkhUO/accepted/host-admission.json)

The signed candidate timing gate requires a visible highlight control, which this capture did not produce. This run accepted zero timing measurements and made no product source change. The next measurement requires an observation of the owned item that detects a real visible highlight within the existing input scope. The 64-item timing limits and authenticated restore acceptance stay open.

## Evidence and Retirement

All four app-owned items closed once. The app and supervisor exited normally. All three outer bundle seals matched the original signed package, all 16,341 protected files matched, and all 57 observed process identities were absent. The consumer, supervisor, compiled module and companion addon roots were removed. The accepted verification SHA-256 is `184b1e1470dabc7b01571619f32dabfb4a42b60867cfde7bce6b5e92e6aef0be`. [Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-live-symbol-pixels.noindex-IIkhUO/accepted/verification.json) · [App Readback](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-live-symbol-pixels.noindex-IIkhUO/accepted/app.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-live-symbol-pixels.noindex-IIkhUO/accepted/retirement.json)
