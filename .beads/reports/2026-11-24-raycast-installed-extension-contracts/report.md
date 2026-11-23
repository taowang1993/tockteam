# Installed Form Values and Common Shortcuts

The signed macOS build `a8a7f128` passed three previously unobserved requirements. Desktop observations now cover 109 of 131 clauses and private installations cover 102. [Verification record](proof.json)

Two extensions each exposed two commands. Each command had two Forms with identical dropdown and text field IDs. All eight Forms began with the same defaults. After saving a different choice and note in each, the test returned to search and reopened every command in a fresh extension process. All eight restored their own pair of values. [Saved and reopened values](evidence/forms.json) · [Restored Form](images/form-isolation-final-scope-restored.png)

The shortcut extension validated that all 17 public shortcut definitions, their platform records and modifier arrays were frozen and survived JSON serialization. TockLauncher displayed both macOS and Windows definitions for every row. The **Record Copy** action updated the selected row, and Back returned to search with the original primary command preserved. Windows behavior and physical keyboard input were outside this Mac session. [Shortcut records](evidence/shortcuts.json) · [Shortcut screenshot](images/packaged-common-shortcuts-dark.png)

The app quit normally. All nine extension processes and all 205 processes seen by the outer monitor stopped. The signed source app stayed intact, and the temporary installation and its 1,439-entry profile were removed. Both focus checks recorded zero focused windows. [Cleanup](evidence/cleanup.json)

In the first attempt the results were visible, but the fallback row remained selected. The corrected check clicked each exact extension result before pressing Return. The initial attempt launched neither of the two commands.
