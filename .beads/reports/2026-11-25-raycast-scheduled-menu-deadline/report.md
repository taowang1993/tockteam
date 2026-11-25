# Installed Menu Bar Loading Deadline

Signed Mac build `0a3fbf12` ran two overdue scheduled menu bar commands. The first worker rendered four changes while still loading. The app recorded the loading timeout 60.3 seconds after the first render marker and closed that worker’s native button. The worker received no test release. The app saved one refresh failure and retained the original activation inputs. [Deadline and Render Receipts](evidence/menu-loading-deadline.json)

The waiting worker started after the first process and native button retired. It finished with its own saved inputs and updated its button. Normal quit closed that second button. All 338 tracked processes stopped, and cleanup removed the temporary app and profile. [Peer Result](evidence/menu-refresh-after-timeout.json) · [Cleanup](evidence/cleanup.json)

The run observed real timers and closed native menu items. Open-menu tracking and action deadlines, physical keyboard operation, and spoken VoiceOver remain open. [Quit Observation](evidence/menu-before-quit-observation.json)
