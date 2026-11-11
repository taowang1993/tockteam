# Submenu and Form Installed Attempt

Original outer and worker exit: **1**. This attempt is preserved as failed; it does not establish submenu or complete Form acceptance. The signed product was 766bae58194fcb238baead419fed974e2ec7c9a1, verifier b893df3c160664f6d5b0b7ccba84d4c25f688c33.

Confirmed findings: **1 tooling finding, 0 product findings**.

1. **P2 — Fixed in the reviewed next candidate:** The verifier treated visible label text nodes with the same name as an input as duplicate form controls. The actual CDP tree correctly exposes the textbox plus StaticText and InlineTextBox labels. A focused empirical regression failed against that extraction and passes with interactive-role filtering. The corrected extractor retains duplicate interactive controls so genuine ambiguity is still rejected. All preceding default/controlled choice, search/filter, tag ordering and callback sequence checks passed; no complete scene acceptance is claimed. No product rebuild is needed.

The failed run produced two canonical dark/no-skin choice captures, with zero runtime errors and failed requests. It observed zero focused app windows. Cleanup passed: all 122 distinct observed actors retired, 17,016 protected files and the source package remained unchanged, and both owned roots were removed after byte-verifying the diagnostic archive. The private profile's 1,370 entries were unchanged through app-copy removal before its owned root was retired. Original failed flags and raw receipts are retained in /Users/taowang/Documents/Codex/2026-10-31/read/work/submenu-form-failed-archive.noindex-AHzeAg. No OS-wide network-confinement or full acceptance claim is made.
