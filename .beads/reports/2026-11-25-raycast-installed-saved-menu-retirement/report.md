# Disabling a Restored Menu Bar Command

The signed Mac app restored a saved menu bar button from its private extension catalog at startup. Its title matched the saved title. The native handle received its initial placeholder, and the app started zero extension workers. The command’s import marker stayed absent. [Native menu observations](evidence/menu-lifecycle.json)

Clicking **Disable** in **Raycast-Compatible Extensions** closed that native handle before the settings request returned. The selected extension stayed installed and became disabled. The app created no replacement handle. The observer saw zero menu clicks and zero tracking callbacks. [Disable result](proof.json) · [Settings screenshot](images/saved-menu-after-disable.png)

The smoke test used a disposable copy of signed build `0a3fbf12`. The fixture seeded one saved menu record using the production catalog. The app screenshots show the launcher window. A scoped observer recorded the native add-on’s real handle and the Settings request. Native menu opening, item selection, keyboard navigation and spoken VoiceOver remain open. [Startup screenshot](images/saved-menu-before-disable.png)

The first recorder stopped at an app identity check. A second run captured the real native close while the Disable request was pending and stopped before receiving the reply. Cleanup retired all 199 and 212 observed processes respectively. The completed run waited for the reply and quit normally. All 226 observed processes exited, and cleanup removed the test app and private profile. [First attempt](evidence/first-attempt.json) · [Early native close](evidence/early-close.json) · [Completed cleanup](evidence/cleanup.json)
