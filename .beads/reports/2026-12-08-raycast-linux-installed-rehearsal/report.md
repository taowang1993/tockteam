# Linux Installed Baseline Rehearsal

The first disposable Linux x64 test stopped before the build. The smoke runner assigned a private temporary path before creating it. The focused regression reproduced the same failure. Commit 821c555d uses the existing directory preparation before entering pnpm. Twenty-four packaged tests passed with one skip.

The next test built both package formats and opened the AppImage launcher. Its package smoke expected 17 operations. The AppImage exposed exactly the 56 operations already approved by the preload tests. Commit 495a46c7 makes both checks use the same fixed release contract. The regression keeps unexpected and missing operations rejected. Twenty-eight tests and TypeScript passed, with one platform-dependent skip.

The clean local retry at 495a46c7 is pending.

All completed rehearsals removed their disposable containers and source archives. The branch remains local. The hosted Debian baseline, an installed recovery run using a prior package, Mac live acceptance and signing remain open.
