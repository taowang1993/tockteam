# Actions Keyboard Check Prepared Before Approval

One disposable signed app copy for 1bcea8cf is staged. The installer verified its signature and recorded the copy’s identity. The prepared test profile still has all seven files. The app stayed closed during preparation. [Copy Receipt](evidence/prepared-installation.json) · [Process Cleanup](evidence/preparation-monitor.json)

The earlier Mac verification spent 3 minutes 34 seconds between starting the install and reaching its launch validation. That exceeded the Actions check’s two-minute approval window. The new launcher adopts and checks the staged copy before asking for permission. It refuses approval issued before readiness and opens only the exact prepared app after the current challenge and fresh receipt match. [Launcher](evidence/run-prepared-actions-keyboard-check.mjs)

Five focused tests passed. They cover the verified copy and profile, refusal of changed inputs and missing approval, one-use receipt binding, the order of preparation and approval, and rejection of an early receipt. The live Sidecar placement, physical keyboard input, and normal quit still need verification with the operator present. [Tests](evidence/approval-timing-tests.json)
