# Ordinary Startup With 64 Saved Menus

The signed 29422c83 Mac app restored all 64 saved menu buttons during ordinary startup on a locked Mac. The first button appeared 2.671 seconds after Electron reported ready and the last appeared at 2.801 seconds. The largest sampled event-loop gap was 379 ms. The profile scheduled refreshes for the next day, and the run observed zero extension workers. [Timing](evidence/startup-timing.json)

Normal quit closed all 64 native buttons. All 75 observed processes retired, and the default link handlers matched. Cleanup verified the identity and contents of all 25,415 files before removing the 3.29 GB fixture, the private profile and the detached app copy. [Proof](proof.json)

The first profile check caught the earlier archive digest inside the startup observer before launch. The corrected observer passed using the same profile. The failed worker retired and its empty temporary directory was removed. [Preparation Recovery](evidence/profile-precheck-recovery.json)

This is one ordinary startup observation. The earlier 735.324 ms value measured a standalone Node process with simulated menu ports. The exact 29422 package retains the previously measured native addon. Physical menu opening and tracking, menu keyboard input, spoken VoiceOver, and normal release signing remain open.
