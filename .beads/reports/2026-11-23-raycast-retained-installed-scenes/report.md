# Retained Mac Compatibility Checks

Six previously unlinked requirements have original Mac observations. Desktop coverage is 106 of 131 and installed coverage is 98 of 131. Both installed Open With actions returned to the original command after Back.

The counts describe requirements with at least one recorded behavior. Eighteen tracker items across eleven families remain unfinished. Each linked record includes the original app result, its hash and the test code or terminal record used to interpret it.

| Requirement | Observed Behavior | Remaining Scope |
| --- | --- | --- |
| Form fields (36) | Two installed launches showed Draft, Enable Notifications and the checkbox description. In a separate run the password field showed its validation error, followed by two valid submissions. [Evidence](evidence/form-labels-and-error.json) | Loading and field-specific help tooltips need their own observations. |
| Open With (45) | Both the current and legacy chooser returned to their original command after Back. The test driver clicked Back and waited for each command’s success text before recording the corresponding native file delivery. [Evidence](evidence/open-with-back.json) | This observation covers Back with one suitable, privately owned viewer. |
| Form navigation (55) | Open Form Details pushed a screen. Back to Form popped it and restored the draft, selected values and focus. The next submit delivered those values and the fixture recorded the search, change and submit callbacks in order. [Evidence](evidence/form-navigation.json) | This run covered one mounted Form and its child screen. |
| Installation approval (114) | The packaged Desktop rejected an approval made stale by a same-URL reload. A fresh decision approved the exact pending local build digest. The previous extension was preserved and the new one was installed disabled. [Evidence](evidence/packaged-approval.json) | The production renderer, preload and Main used a test response for the native dialog. Upstream build approval and a normal installed-app run remain open. |
| Disable and restart (115) | Disable changed the selected peer to disabled. It remained disabled after restarting the installed launcher. The other selected command and its settings were preserved. [Evidence](evidence/disable-and-reopen.json) | This observation covers disabling a selected extension and persistence across restart. Removal and rollback require separate evidence. |
| Commands and arguments (116) | With two private extensions selected, a required argument blocked the first launch. Switching commands preserved the draft and the sibling command received its exact arguments and context in a separate worker. [Evidence](evidence/multiple-command-arguments.json) | Command preferences and separation of data directories require separate evidence. |

The earlier chooser report listed Back as unobserved. Its original driver waited for the command’s success message after clicking Back, then recorded the step. The archived result contains both successful steps from the same command session. The original supervisor timed out during cleanup. A separate check verified removal of the private viewer, file association and launcher. [Original result](evidence/open-with-back.json)

These observations come from earlier signed builds. The current signed product is 8740c9b9. The physical keyboard, VoiceOver and other open acceptance checks retain their existing status.
