# Guarded Command Shortcut Check

Use the signed package referenced in the preparation record and the first-party **Guarded Shortcut Check** extension. Stage a disposable copy with a unique bundle identifier and both URL scheme declarations detached. Capture the current default link handlers before and after. The live run requires the supplied extended-display tool, its owned CDP connection, a disposable profile, and immediate permission for foreground actions. Collect native input from the guarded session. Record actual CSS dimensions, device-pixel dimensions, scale and display identity.

| Check | Expected Observation |
| --- | --- |
| Save and Record | The approved test command starts unassigned. Record a scoped test key, observe release, save it, and observe its actual registration status. While recording, the test command and Root bindings pause. Cancel and document reload restore the owned registrations with each saved value intact. |
| Registration Conflict | A separate owned fixture holds the test registration. Registering it in TockLauncher reports Unavailable. Release the fixture and verify registration without changing either app’s unrelated shortcuts. |
| View and Inputs | Activate **Check Shortcut View** from the saved shortcut. Record input focus and dialog bounds. Enter the fixed test value `tockteam-test-only`, cancel, then reopen to verify a blank input and zero canceled launches. Repeat the retirement check through reload. Submit once to reach **Shortcut View Ready**. Keep the passphrase value out of results. |
| No-View and Menu | Activate the no-view command once and observe its completed worker run with the launcher hidden. Activate **Check Shortcut Menu** and observe **Shortcut Menu Ready** and its item. Verify ownership stays with the menu when the view or no-view shortcut runs. |
| Current-Owner Failure | Activate **Check Shortcut Failure**. Its worker deliberately fails at startup. Observe **Command Could Not Run** from the current owner. Record which notification path macOS actually presents and whether its owned fallback is exercised. Retire the owner and verify that stale callbacks produce no second notification. |
| Quit and Cleanup | Observe normal quit and every owned app, helper and worker stopping. Verify the test registrations and private profile were removed. Keep the same interrupted-run cleanup proof if the check stops early. |

Record each observation with its input source, owning session and outcome. Leave unexercised branches open. The separate 735.324 ms saved-menu restoration gate still requires its own measurement.
