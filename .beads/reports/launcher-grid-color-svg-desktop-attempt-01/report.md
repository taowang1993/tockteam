# Grid Color and SVG Desktop Attempt 01

This direct signed-app attempt did not pass. The dark scene opened and produced one capture, then the SVG green-field pixel assertion failed: the sampled red channel was 36 while the expected value was 37. The light appearance was not reached.

- Source revision: 7e727e921e796a2409ebe79ce3f24459098f8b08
- Signed product revision: aae4bd2f03574331018cb551a610e71029fd2c16
- The app result records cleanup as passed and the supervisor records its worker stopped with exit code 1. The app session did not record a normal exit, so this report leaves normal exit unknown.
- Root inspected the one retained dark capture and recorded no visible confirmed product finding; the complete scene still failed at the pixel check. The exact visual-review receipt is linked from `verification.json`.
- The app reported unchanged source ASAR/native files, matching source bundle seal, no protected-file changes, no remaining owned processes, and no SecurityAgent appearance. The archive also records a full protected-file readback and profile inventory before removing the two owned temporary roots.
- Source-only tests passed for the committed implementation, but they do not establish the rendered pixels that failed here.

Total confirmed findings in this app attempt: 1 tooling finding; 0 product findings.

1. **[P2] Exact screenshot RGB equality rejected a one-level difference.** The proof in scripts/raycast-grid-color-svg-proof-scene.mjs stopped at the SVG green field. A correction using the existing bounded RGB image comparison is prepared; exact computed CSS, source bytes, appearance and alpha remain checked. The correction and fresh app result are not claimed by this failed-attempt record.

The fixture blocks `fetch` and the scene records page requests. The `externalNetwork:false` field describes the authorized action boundary; it does not claim OS-wide network confinement. No light-appearance, native accessibility, or whole-goal acceptance is claimed.

Raw terminal evidence, the preflight stop, source receipts, full profile/protected inventories, and bounded logs are retained in the private archive at /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-grid-color-svg-failed-attempt-archive.noindex-lzHa0W.
