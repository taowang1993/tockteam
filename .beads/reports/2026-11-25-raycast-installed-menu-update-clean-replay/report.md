# Installed Menu Bar Update Recheck

Signed Mac build `0a3fbf12` restored two saved menu bar buttons in a temporary installation. The test then used **Review and Install** with a simulated approval response for the exact second-version digest. The real Settings handler closed both original buttons before it returned. It installed version two disabled and kept version one available for recovery. The sibling extension stayed installed and enabled, and its button returned from saved state. [Update Receipt](evidence/menu-update-after-approval-terminal-observation.json) · [Updated Settings](images/saved-menu-after-update.png)

The corrected recorder returned the child list and the supervisor exited successfully. The original recorder failure remains in the preceding report. [Original Attempt](evidence/prior-qualified-update.json)

Normal quit closed the sibling’s replacement button once and the app exited successfully. Cleanup accounted for all 208 observed processes and removed the temporary app and profile. The check kept the app inactive, used a simulated dialog response and recorded zero native menu clicks or tracking callbacks. Physical menu navigation and spoken VoiceOver remain open. [Quit Receipt](evidence/menu-update-before-quit.json) · [Cleanup](evidence/cleanup.json)
