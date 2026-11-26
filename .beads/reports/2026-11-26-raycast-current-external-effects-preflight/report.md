# Signed Selection and Paste Preflight

Signed build c709d381 and both private receivers passed file-only preparation. The launcher copy is sealed and unclaimed, and both receivers are unopened. All monitored processes retired. [Evidence](proof.json)

Both earlier entry points accepted a receipt from January because they checked only the date format. They now use the same guard and require the actual UTC confirmation time and the exact build, installation, and receiver digests. Seven regression cases passed. Run mode also refused a missing receipt before creating a run directory.

The ordinary selected-text read, actual Accessibility denial, and separate-app Paste remain open. The setup did not launch the launcher or receivers or use the clipboard.
