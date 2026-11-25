# Installed Menu Bar Update

Signed Mac build `0a3fbf12` restored two saved menu bar buttons in a temporary installation. The test then used **Review and Install** with a simulated approval response for the exact second-version digest. The real Settings handler closed both original buttons before it returned. It installed version two disabled and kept version one available for recovery. The sibling extension stayed installed and enabled, and its button returned from saved state. [Update Receipt](evidence/menu-update-after-approval-terminal-observation.json) · [Updated Settings](images/saved-menu-after-update.png)

Normal quit closed the sibling’s replacement button once. The app exited normally, then the recorder failed because it omitted its child list. The supervisor reached its seven-minute deadline during cleanup. The original process record and a separate cleanup accounted for all 255 observed processes and removed the temporary app and profile. The recorder correction passed its file-only check. [Quit Receipt](evidence/menu-update-before-quit.json) · [Cleanup](evidence/cleanup.json) · [Recorder Correction](evidence/recorder-correction.json)

The app stayed inactive and recorded zero native menu clicks and tracking callbacks. Physical menu navigation and spoken VoiceOver remain pending.
