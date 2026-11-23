# Selected Text With a Stale Target

The signed 0ec1988e Mac helper rejected a selected-text request for a test process whose saved start time was deliberately wrong. The extension’s **Read Selected Text** action displayed “Error: The captured selection target is unavailable”. The helper returned `target` on its one request. The production command renderer ran in JSDOM. [Command result](evidence/command-result.json)

The check used a test-owned process with no windows. It returned before looking up a focused element or reading text. The extension worker, native helper and test process stopped, and their private files were removed. The selection-specific macOS permission-denied response and the normal installed selection check remain open. [Native response](evidence/native-result.json) · [Run record](evidence/observed-run.json)

An earlier attempt ended with a recorder error during cleanup and retained no result. Its process group retired, and its empty temporary directory was later removed. [Earlier error](evidence/initial-error.log)
