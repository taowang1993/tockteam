# Mac Selected Text and Paste

December 19, 2026 · `tockteam-qwzg.8.33` and `tockteam-qwzg.8.35`

**Both actions passed in one system launch.** macOS identified TockTeam Desktop (`ai.deepseek.tockteam-desktop`) as the app receiving the permissions. The December 17 supervised launch had attributed the checks to Codex.

| Action | Launcher Result | Independent Check |
| --- | --- | --- |
| Read Selected Text | External Selected Text Matched | The first document retained the exact selected sample through the read. |
| Paste External Text | External Paste Succeeded | The second document began empty and contained exactly the expected sample after one paste attempt. |

The operator chose **Run Check**. This replaced the clipboard with sample text. The driver neither read nor saved the prior clipboard. It verified the original test process and document before opening the launcher for each action. It made no changes to system permissions.

## Permission Evidence

The [record](proof.json) pairs launch and helper process IDs with scoped macOS permission events and the action times. Each selection helper had two successful Accessibility checks, with TockTeam Desktop recorded as responsible and as the subject. During the paste, the app itself checked Accessibility and PostEvent. WindowServer also checked PostEvent for that app. All seven preflights recorded `authValue=2`. The second test document independently verified delivery.

The copy ran through Launch Services using `open` with a separate profile, an inspector for the test, and the mock keychain. Its parent process was launchd. This verifies system launch attribution without a physical double-click in Finder. The private, ad hoc signed build at `1bcea8cf` matches the December 17 build. The signature, complete bundle fingerprint and fixture digest matched before use. This result is specific to that build and the Mac’s existing permissions.

## Interruptions and Cleanup

An initial startup timed out. After a restart, a system notification took foreground focus before **Read Selected Text**. The driver stopped before either action. It removed that installation and its documents. The retry required two matching focus samples and a fresh **Run Check** choice. The launcher screenshots show the ready state and **External Selected Text Matched**. Paste hid the launcher, so its result comes from the action and the receiving document.

Both runs retired their processes and removed all four private roots per run. At `831ed633`, 167 tests in 22 files passed across Finder, selection, helper lifecycle and paste. Their disposable directory was removed. These checks leave broader compatibility and release verification open.
