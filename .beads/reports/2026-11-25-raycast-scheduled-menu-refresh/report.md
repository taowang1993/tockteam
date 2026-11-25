# Installed Scheduled Menu Bar Refresh

Signed Mac build `0a3fbf12` restored two saved menu bar buttons and started their overdue one-hour refreshes automatically. Each last-run record was about six hours old. The first worker stayed active while the second remained queued beyond the scheduler’s one-second staggering window. The second worker started after the first retired. Each ran once during the observation. [First Worker](evidence/menu-refresh-first-held.json) · [Second Worker](evidence/menu-refresh-second-held.json)

Both workers received the background launch type and their own saved query, fallback text, and launch context. The stored launch inputs and selected extension stayed the same. Each native button received its updated title. [Settled State](evidence/menu-refresh-settled.json) · [Settings Capture](images/scheduled-menu-refresh-settings.png)

Normal quit closed both native buttons. Both extension workers and all 219 tracked processes stopped, and cleanup removed the temporary app and profile. The test observed closed menus with zero click and tracking callbacks. Tracking deadlines, physical keyboard interaction and spoken VoiceOver remain open. [Quit Record](evidence/menu-before-quit-observation.json) · [Cleanup](evidence/cleanup.json)
