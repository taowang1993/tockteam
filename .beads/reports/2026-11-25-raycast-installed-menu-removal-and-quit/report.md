# Installed Menu Bar Removal and Quit

Signed Mac build `0a3fbf12` restored two saved menu bar buttons in a disposable installation. The test extension commands stayed idle. **Remove Extension** and **Confirm Remove** closed the removed extension’s native button before the settings request finished. Its installation was gone when the request returned. [Initial and removal observations](evidence/menu-removal-after-remove-terminal-observation.json) · [Settings after removal](images/saved-menu-after-remove.png)

Removal also closed the other button during the menu rebuild. The sibling extension stayed installed and enabled, and the app restored its button from the saved state using a new native handle. The app closed that replacement exactly once during normal quit, before the recorded before-quit event. [Surviving Button](evidence/menu-survivor-active-before-quit.json) · [Native Close at Quit](evidence/menu-native-close-03-01.json)

The app exited successfully. All 265 observed processes stopped, and cleanup removed the test copy and profile. The observer recorded zero menu clicks and tracking callbacks. The earlier **Disable** case remains separately verified. Updating an extension, opening the native menu, selecting an item, keyboard navigation and spoken VoiceOver remain open. [Cleanup record](evidence/cleanup.json) · [Prior Disable case](evidence/prior-disable.json)
