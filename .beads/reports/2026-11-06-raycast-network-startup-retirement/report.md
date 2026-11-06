# Network and Startup Child Retirement

The first-party network and canceled-startup fixtures now verify retirement of their exact spawned children instead of probing numeric process groups after cleanup.

Confirmed findings: 1, fixed in both affected fixtures.

1. **P2 — Post-Cleanup Numeric Group Queries.** tests/fixtures/user-raycast-node-network.ts and tests/trusted-raycast-first-use.test.ts could query reused process identifiers. The network factory now installs the existing spawn observer before constructing its Manager and checks each observed exact-child receipt after manager.close. Its retained certificate child and the retained startup child use the public hasOwnedChildRetired group proof after existing owned cleanup.

Root verified exact prescribed transformations: command strings, certificate configuration, server/custody/native-denial controls, startup behavior assertions and all other bytes are unchanged. No new proof framework or product source change was introduced. This is test-only maintenance, so no artificial RED was added. All three review references were applied; independent review found 0 material issues.

Fresh execution passed the one exact loopback TLS/held-HTTPS retirement test and only the revocation-during-pending-startup test, which covers capability, owner and superseding-command revocation. The TLS peer, HTTPS peer and unfinished response all closed. The certificate process and command child retired, and the private network root was removed. All three startup children retired. Direct TypeScript noEmit passed. These are separate focused results, not a broad first-use or network-suite claim.

The one-day certificate and key stayed in the private fixture; no trust store or Keychain was changed. The first-use test-name filter excluded the separate pinned-artifact build case. No external provider, third-party extension command, user account, clipboard, native UI, app replay, completed human steps or native64 benchmark ran. Broader cleanup classification and full compatibility acceptance remain open. Commands/exits/raw output and hashes are archived alongside this report.
