# Signed SDK Selected-Text Permission Check

macOS denied an Accessibility request from the signed TockTeam native helper. An isolated Raycast test extension called the packaged `getSelectedText()` API and received `macOS Accessibility permission is required for selected text`. Its callback recorded the expected refusal and the command completed successfully. [Test Result](evidence/sdk-permission-receipt.json)

The background test combined the exact `f0703077` manager and selected-text reader with the signed helper and packaged command worker. It supplied a deliberately stale identity for a private test process. The denial resolved before any selected text was read. The test used no clipboard or window-control operations. The retry observed both owned process groups stop, closed the native helper transport, cleared its runtime directory, and removed its background job. [Test Fixture](evidence/verify-selection-sdk.mjs) · [Terminal State](evidence/retry-terminal-state.txt)

The first attempt stopped when its test monitor attached before the worker was registered. The attempt produced no native response, and that worker group's retirement remains unverified. A later scan found zero matching current worker markers. The retry registered the worker before starting the monitor. [First Attempt](evidence/first-attempt.stderr)

The successful retry adds permission-denial evidence for clause 81. A successful selected-text read from a separate app, Finder selection and Reveal, Paste, and live installed acceptance remain open. The tracker retains 18 open items, including 13 live Mac or iPad checks. [Evidence Index](proof.json)
