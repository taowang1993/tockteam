# Google Translate Preview and VS Code App Lookup

On c709d381, the pinned Google Translate extension reached protocol readiness in its isolated Node process. The manager closed it, retired the process group, and removed the temporary workspace. The test ran without search text. It covers startup and teardown. The eligible source total is now 7,653 passes and 12 skips, with three files still held. [Passing test](evidence/google-preview.tap)

The first run under macOS’s command sandbox could not complete retirement because the sandbox barred the system process-list utility. The standard local rerun passed. The original failure and receipt for its scratch cleanup remain available. [First run](evidence/google-preview-sandbox-failure.tap) [Cleanup receipt](evidence/google-preview-scratch-retirement.json)

The signed SDK and compiled Main lookup callback returned the installed Visual Studio Code bundle’s metadata through the packaged arm64 helper. The check supplied a simulated window owner and one app-search root. Guarded first-use, stale-owner and closed-window requests were rejected before the lookup. The VS Code Recent Projects view remains unverified. [Metadata receipt](evidence/vscode-metadata.json)

The tracker still has 15 unfinished compatibility leaves and three wider items. The final release, live provider, and physical macOS acceptance remain open. [Evidence index](proof.json)
