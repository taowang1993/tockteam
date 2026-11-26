# Signed Finder Preflight

Signed build c709d381 passed the Finder input check with and without the prepared reference. The private app remains unopened. The runner checked its signed package, three test samples, and the exact installation reference. All monitored processes retired. [Evidence](proof.json)

The first after-copy check rejected the reference filename. The corrected reference contains the same bytes and points to the same unopened copy. The original failure is retained.

The helper in the staged app matches the signed source helper and the binary that refused three invalid requests on the earlier build. This preflight read their bytes. It did not invoke the helper or contact Finder.

The operator still needs to see the three Reveal highlights and verify the selected file-and-folder pair. The actual macOS Automation result remains open.
