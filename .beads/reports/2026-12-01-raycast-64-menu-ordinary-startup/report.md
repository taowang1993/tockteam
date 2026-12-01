# Ordinary Startup With 64 Saved Menus

The signed d9fd4fd5 Mac app restored all 64 saved menu buttons during normal startup. The first native button was recorded 3.249 seconds after Electron reported ready. The last was recorded at 3.388 seconds. The largest sampled event-loop gap was 503 ms in the 3.951-second observation. The test profile scheduled the saved refreshes for the following day. No extension workers were observed during restoration. [Timing](evidence/startup-timing.json)

Normal quit closed all 64 native buttons and all 81 observed processes retired. The default link handlers matched. Cleanup verified every file in the 3.29 GB catalog before removing it along with the private profile and app copy. The signed source app was preserved. [Proof](proof.json)

The first profile check read the wrong saved-button field and stopped before app launch. After correcting the field check, the same private profile passed. [Preflight Recovery](evidence/profile-precheck-recovery.json)

The 1,786.6 ms result from dadfb8ba timed a direct restore on ca191eed. The 735.324 ms event-loop gap came from a standalone Node run. The ordinary startup observation includes other startup work. The two-menu overdue refresh proof remains at 908f539a. Physical menu opening, keyboard, spoken VoiceOver and normal release signing remain open.
