# Installed Selection and Paste Runner

The ordinary signed app at `3aa09d773cd5` shows a startup window before its workbench is ready. The old runner armed the external receiver before startup and requested the launcher with `--toggle`. The revised runner waits for the packaged workbench, arms the owned receiver, confirms focus and the expected field state, then opens the launcher through the standard workbench bridge.

The supervisor now keeps each completed action and its receiver result when a later step fails. It checks process retirement and owned-copy cleanup independently of the two action results. The old supervisor failed the regression check because it required two cases to summarize any evidence. Eighteen focused tests and file-only preflight passed with the revised runner.

The installed selection, Paste and selection-specific permission denial remain open. The earlier separate-app selection and Paste receipts remain valid for their original runs.
