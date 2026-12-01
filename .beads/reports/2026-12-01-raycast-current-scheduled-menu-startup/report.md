# Saved Menu Startup on the Corrected Mac Build

Signed build d9fd4fd5 restored two saved menu buttons during startup. The production scheduler ran both overdue one-hour refreshes. The first worker retired before the second started. Each received its own saved arguments, fallback text and launch context. Both buttons updated, and the persisted launch inputs stayed intact. [Run Result](evidence/result.json)

The closed menus recorded zero clicks and tracking callbacks. Both buttons closed on normal quit. All 208 observed processes retired, both default link handlers matched, and cleanup removed the installed app, its profile and the verification copy. The original signed candidate was retained. [Verification](proof.json)

The first attempt passed the wrong directory to the fixture and stopped before launch. The second stopped at startup because the observer still pinned the November archive. Both attempts retired their temporary files and processes before the next run. [Fixture Refusal](evidence/initial-refusal-cleanup.json) · [Archive Refusal](evidence/observer-refusal-cleanup.json)

This run covers automatic startup with two saved menus. The 64-menu controller benchmark and the 735.324 ms standalone measurement retain their original scopes. Physical menu tracking, keyboard input, spoken VoiceOver and normal release signing remain open.
