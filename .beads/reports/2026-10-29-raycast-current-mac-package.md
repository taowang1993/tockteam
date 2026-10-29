# Current Private Mac Build and Desktop Proof

The current product build and quick stage pass, and a fresh private Mac app runs the real composed Desktop command flow. Command arguments, opening Actions, a completed background sibling, a view handoff, metadata preservation, two clean quits and a fresh reopen all pass. The native menu module loads and its unused controller closes in both Main sessions. [Proof](2026-10-29-raycast-current-mac-package/proof.json) retains exact source/output/package pins, terminal process receipts and four allowlisted screenshots.

Total confirmed findings: **1**, fixed.

1. **P2 — Private package setup lacked its temporary folder.** Pinned pnpm refused before deploy because scripts/raycast-private-mac-package.mjs had not created the private work/tmp selected by the existing package-tool environment. Commit8565c34b creates it before any package tooling. The failed first attempt is preserved; the fresh retry builds and verifies its signature/assets/notices.21 focused package checks pass. This changes verification setup only; product source and the compiled outputs stay unchanged after the successful root build.

The build records2472 stable inputs and205 outputs,19 of which changed from the prior build. The staged runtime retains292383 entries; only the desktop client debug map changes, with no removed entry or Node binary change. The normal build passed; no second reproducibility build is claimed. A read-only after snapshot was started too early, stopped cleanly and explicitly excluded; the accepted after-final snapshot ran after staging completed. Large complete stage snapshots remain private and hash-pinned.

The private ad-hoc app is version0.1.14 with Electron42.3.0/arm64. Static package inspection verifies66 assets and retained notices, plus a bounded no-follow vendor scan. It is uninstalled and unnotarized. The real composed app preserves HOME, uses mock Keychain and isolated application/profile data, keeps its windows inactive on the user-approved main display and uses owned loopback CDP. Both native ABI6 constructor/close checks create no visible menu.

All26 observed build/preparation actors and105 composed-app actors stopped, with no remaining owned processes, new SecurityAgent, browser errors/failed requests or changed protected files. The ASAR and native module stay unchanged throughout the two sessions. All four screenshots use built-in dark/no skin,1512×949 CSS at2× and3024×1898 PNGs. Parent visually inspected all four before transactional publication.

![Current Packaged Command Handoff](2026-10-29-raycast-current-mac-package/packaged-command-handoff.png)

This is current first-party composed private-package evidence. The [12-command approved third-party matrix](2026-10-29-raycast-command-matrix.md) retains its separate exact-output controlled results; it was not rerun inside this composed package. Real native popup/physical-input/accessibility, provider/account cleanup, system installation and human acceptance remain unverified. The root test result remains separately disclosed with its environment-blocked Graph check. The full131-clause acceptance audit and goal remain incomplete. The installed app is unchanged; restart a newly built Electron app to use the fixes. No push occurred.
