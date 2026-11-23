# File Selection and Open With Callbacks on macOS

The original Mac checks verify five previously unlinked parts of the compatibility table. Four cover file selection and the lifetime of a file dialog. The fifth covers successful callbacks from the current and legacy Open With actions. This review uses the original signed versions and required no repeat interaction.

| Clause | Observed behavior |
| --- | --- |
| 31 | Exact file, folder and multiple-selection values. |
| 32 | Three configured filters returned the expected selections. Files Only was independently observed on a native sheet. |
| 33 | Selected private paths and one change callback per field. Cancel preserved all values. |
| 34 | User selection and cancellation, timeout, owner close and replacement of the running command. |
| 87 | Two successful callbacks matched the originating current and legacy Open With actions and sessions. |

On the signed file-picker build `b44a69e9`, the operator selected **visible.txt**, **Sample Folder**, then **.hidden.txt**, **second.txt** and **Sample Folder** together. Each field reported one change. The operator confirmed reopening **Files Only** and choosing Cancel. The extension verified that the values stayed intact. Its test callback then returned false after recording success, causing the misleading “Form submission was not accepted” banner. The app exited normally and all 34 observed processes stopped. Default values, a native Cancel event, control-level focus and typed submission remain unverified by this run. [File selections](evidence/file-selection.json) · [App observations](evidence/file-selection-app.json) · [Cancel confirmation](evidence/user-cancel.json)

A second check observed the same native file sheet detach after 60,122 milliseconds. In a separate run, closing the owner detached its sheet. The later replacement step in that run failed. A standalone replacement then passed with the original owner alive and a new command child. The timeout, combined attempt and standalone replacement retired 51, 107 and 62 observed processes respectively. [Timeout](evidence/file-dialog-timeout.json) · [Owner close and command replacement](evidence/file-dialog-close-and-replace.json)

On signed build `dd16a820`, the viewer received the 73-byte document twice. Each accepted Open With request and successful extension callback carried its originating action and session. Both apps exited normally. The observer timed out during final cleanup and a separate check verified removal of the test copy and file association. Cancellation of an in-flight Open With request remains open. [Open With callbacks](evidence/current-and-legacy-open-with.json)

The ledger now records at least one Desktop observation for 100 of 131 clauses and an installed-app observation for 93. Each count describes the specific scenes observed on the recorded builds. The tracker lists 18 unfinished items across 11 families. [Evidence mapping](proof.json)
