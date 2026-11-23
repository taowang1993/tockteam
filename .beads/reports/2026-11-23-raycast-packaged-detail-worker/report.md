# Packaged Extension Detail Runtime

The signed Mac build of TockLauncher 0.1.14 ran a first-party Raycast extension in its bundled Node worker. Its launcher HTML, JavaScript and CSS came directly from the signed app. Searching for the command and pressing Enter opened its standalone Detail. The test used a private headless Chromium window and an in-process connection to the production command owner and manager.

| User action | Observed result |
| --- | --- |
| Open the command | The renderer showed “Standalone Body” with a named “Loading Detail” progress bar above the Markdown. |
| Finish Loading | The command changed its state. The progress bar disappeared and the Markdown stayed visible. |
| Show Rows | The first selected row showed “First Body” with its own progress bar above the Markdown. |
| Select Second Row | The renderer sent the selection to the extension. The worker returned an updated view for the second row, which showed “Second Body” without a progress bar. |

Both progress bars measured 4 CSS pixels high. The check consumed only the three packaged page resources. The worker and browser closed, all 6 observed processes exited, and the temporary data was removed. [Runtime observations](evidence/signed-renderer-and-worker.json)

The launcher catalog and Electron IPC connection used local test adapters. The signed Electron desktop app itself, macOS focus and spoken VoiceOver still need their own checks. [Verification details](proof.json)

Three earlier test attempts stopped at a search-field selector, the readiness wait and an ambiguous grid selector. Each attempt retained its original result. Their browser profiles were removed after process cleanup. [Earlier attempts](evidence/earlier-profile-cleanup.json)
