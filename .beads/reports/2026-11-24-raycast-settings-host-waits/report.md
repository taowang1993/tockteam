# Saved Settings in TockLauncher

All ten checks read the expected value from the running Settings host. They used TockLauncher’s Settings renderer, the Settings shell and preload from signed revision a8a7f128, and a private profile in a hidden Electron window. The fixture supplied the installation and enablement state. [Run and readbacks](evidence/completed-result.json)

| Settings Page | Saved Values and Error Handling |
| --- | --- |
| Calculator | Precision saved as 4. The fixture rejected 13, kept the draft, and saved the correction to 6. |
| UUID / GUID Generator | The editor kept an invalid draft and saved an empty list after correction. |
| Google Translate | Chinese (Simplified) saved as the primary language. The test proxy value saved and cleared. The fixture’s enable switch updated. After a competing edit, Refresh Settings kept German and French, and Save Preferences persisted both. |
| Kaomoji Search | Display Mode saved as Grid. |
| Can I Use | The host rejected an invalid list, then saved and reopened the canonical value `chrome 100,firefox 100`. |

After the conflicting language edits, the screenshot shows German, French and the saved confirmation. The host journal records the rejected revision and the successful retry. [Screenshot](images/saved-settings.png) · [Host journal](evidence/settings-journal.json) · [Final stored values](evidence/saved-settings.json)

The first run verified eight values before its screenshot had half the expected pixel dimensions. The corrected driver used the original fixture’s capture operation and supplied the missing message in the fixture’s disabled update service. The second run captured 3024 × 1898 pixels and verified all ten values. Both hosts quit normally and cleanup removed both temporary profiles. [First run](evidence/first-result.json) · [Completed run cleanup](evidence/completed-cleanup.json)
