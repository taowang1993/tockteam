# Refreshed Private Mac Native Renderer

The private signed TockTeam app now contains the reviewed native SVG renderer from source 606f8ebb. Exactly one runtime member changed: menu-native.node. The JavaScript payload and other resources match the prior package. The universal arm64/x86_64 addon targets macOS 12; nested and outer ad-hoc signatures passed strict verification.

The actual app loaded the signed addon twice. Its bounded PNG/SF Symbol check completed 43 drawing jobs and 24 output images, passed pixel and glyph-identity checks, rejected malformed inputs, recovered after failures, and quit cleanly twice. There were zero owned user-extension command children, visible menus, or global input events. These are native output images, not Desktop screenshots.

The outer proof did **not** pass its completion gate: the local wrapper omitted cleanup:stop on normal return and retained stopped:false / verificationProcessComplete:false. Those original receipts are preserved unchanged. A separately reviewed offline assessment verified all 17,121 protected files, the signed bundle, and current absence of 109 observed actor identities. Evidence and temporary profiles were then archived and verified before both runtime roots were removed. The future wrapper correction passed syntax review; the app was not replayed.

Two earlier compilation wrappers failed while cleaning empty Clang directories (including observed mode 0750). Their raw outputs and failures remain in the archive. The final normal compilation and repack both succeeded.

This closes only the private native-package refresh checkpoint. Actual SVG pixel coverage, the full native matrix, cancellation during pending jobs, physical interaction, system installation, provider/account flows and human acceptance remain open. Universal compilation does not prove x86_64 execution. The full goal still has 13 broad families remaining; 37 groups / 131 clauses /exactly 3 exclusions / 6 approved controls are unchanged.

The separate macOS Automation consent check has not run; its approval is still pending.

Verification and exact artifact hashes are in verification.json. The archived evidence includes all runtime files; 945 symlinks are retained as metadata without following or recreating them.
