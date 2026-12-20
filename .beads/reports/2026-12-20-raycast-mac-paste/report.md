# Mac Selected Text and Paste

December 20, 2026 · `tockteam-qwzg.8.33` and `tockteam-qwzg.8.35` · `fcaad5b5`

**Blocked by macOS Accessibility.** The operator chose **Run Check**. The launcher attempted **Read Selected Text** once and displayed “Error: macOS Accessibility permission is required for selected text”. The test stopped before **Paste External Text**. The clipboard and system permissions were unchanged.

## What the Run Verified

The first temporary document held the exact sample through four consecutive checks of focus, visibility and selection. Its text and selection remained intact after the refusal. The [run record](proof.json) ties both denied Accessibility checks to the signed test app. The helper requested access and macOS identified TockTeam Desktop (`ai.deepseek.tockteam-desktop`) as the responsible app and permission subject. Both checks returned `authValue=0` before the read action. The [native reader](../../../src/user-raycast-applications.m#L218) checks trust before accessing the focused field.

The [earlier successful run](../2026-12-19-raycast-mac-permissions/report.md) used the same app identifier and sample extension with a different bundle. The evidence does not establish why access differed. This run confirms the refusal behavior. Native insertion after the [Paste timing fix](../2026-12-20-raycast-paste-timing/report.md) remains unverified. Zero new product defects were confirmed.

## Build and Cleanup

The local ad hoc signatures were verified. The build was neither published nor notarized. All 208 compiled outputs matched the reference build. Type checking, 170 focused tests in 22 files and nine test-runner checks passed. Launch Services opened the isolated installation on the extended display. The driver used a mock keychain and preserved the home directory.

I inspected the ready state at the native and desktop sizes and the refusal at the native size. The launcher reported no page errors, console errors or failed requests. The test processes exited and all four temporary directories and the build were removed.

For the next attended run, pause with the verified copy available so the operator can decide on Accessibility access for that exact copy before choosing **Run Check**. Confirm the original selection and a single insertion into the empty second document separately.
