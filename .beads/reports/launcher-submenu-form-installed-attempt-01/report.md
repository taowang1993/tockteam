# Submenu and Form Installed Attempt

Original outer and worker exit: **1**. This attempt is preserved as failed; it does not establish submenu or complete Form acceptance. The signed product was 766bae58194fcb238baead419fed974e2ec7c9a1, verifier d8c2fb2f5d09ec2de04652ab80f9c8d8bb6754c6.

Confirmed findings: **1 tooling finding, 0 product findings**.

1. **P2 — Fixed in the reviewed next candidate:** The verifier assumed that Escape immediately closes a nonempty choice search. The source deliberately clears the query first; the next Escape closes it. The public installed assertion observed empty text instead of English. The same layered behavior applies to action-submenu searches, so all three verifier paths now explicitly check clearing before closing or popping. No product rebuild is needed.

The failed run produced one inspected canonical dark/no-skin dropdown capture, with zero runtime errors and failed requests. It observed zero focused app windows. Cleanup passed: all 135 distinct observed actors retired, 17,010 protected files and the source package remained unchanged, and both owned roots were removed after byte-verifying the diagnostic archive. The private profile's 1,370 entries were unchanged through app-copy removal before its owned root was retired. Original failed flags and raw receipts are retained in /Users/taowang/Documents/Codex/2026-10-31/read/work/submenu-form-failed-archive.noindex-QW4Hnj. No OS-wide network-confinement or full acceptance claim is made.
