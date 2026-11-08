# Current Host Compatibility References

The audit rechecked **47 source references** across Main, the command manager, the installer and the command owner. They span 42 clauses in 17 groups. It confirmed ten outdated source pointers and one broken File Picker test fixture. The evidence distinguishes the source behavior at each anchor from the wider compatibility clause. [Source Review](evidence.json) · [Current Ledger Overlay](ledger-overlay.json)

1. **P2 · File Picker Test Fixture** The production binding calls the guarded dialog wrapper. The test still stubbed the older Electron call and raised a ReferenceError. **230d8fff** gives the fixture the current wrapper, preserves the owner and flag assertions, and refreshes e112. The isolated test and complete focused rerun passed. [File Picker Test](/Users/taowang/projects/tockteam/tests/user-raycast-file-picker-main.test.ts:22)
2. **P3 · e113** Owned File Picker selection, cancellation and close. [Current Source](/Users/taowang/projects/tockteam/src/user-raycast-manager.ts:823)
3. **P3 · e231** Frozen SDK identity, creator, mode and launch type. [Current Source](/Users/taowang/projects/tockteam/src/trusted-raycast-compat-api.ts:602)
4. **P3 · e239** Assets and support paths derived from the approved runtime snapshot. [Current Source](/Users/taowang/projects/tockteam/src/user-raycast-manager.ts:273)
5. **P3 · e251** Child-projected launch metadata and the fixed medium text-size level. [Current Source](/Users/taowang/projects/tockteam/src/user-raycast-child.ts:501)
6. **P3 · e267** Pre-launch selection target capture and owner checks. [Current Source](/Users/taowang/projects/tockteam/src/main.ts:2884)
7. **P3 · e278** Private application requests, bounded replies and cancellation. [Current Source](/Users/taowang/projects/tockteam/src/user-raycast-manager.ts:383)
8. **P3 · e282** Session-bound application lookup with captured view and current menu behavior. [Current Source](/Users/taowang/projects/tockteam/src/main.ts:2877)
9. **P3 · e284** Guarded browser, local-file and application-selector opening. [Current Source](/Users/taowang/projects/tockteam/src/main.ts:2958)
10. **P3 · e390** Exact provider registration and admission of the independent S256 authorization. [Current Source](/Users/taowang/projects/tockteam/src/main.ts:2838)
11. **P3 · e414** Bounded OAuth cleanup diagnostics from the owned shutdown. [Current Source](/Users/taowang/projects/tockteam/src/user-raycast-manager.ts:627)

All **192 focused checks** and TypeScript passed. A new controlled fixture held the application catalog response for a manifest default, closed the view owner, and verified that close waited for the provider to drain. The late response could not create a child or publish a result. A second fixture verified the frozen SDK snapshot for identity, creator, mode and launch type. The other checks used injected readers and dialog stand-ins. [Exact Commands and Results](verification.json)

The earlier fixture review and helper-digest check plus these 47 source reviews leave **35 references in the fixed impact set**. The refreshed File Picker test was outside that set. The Main batch-reader wiring, modal-time document retirement during approval, live provider cleanup, and native and human acceptance still need their own evidence. The scoped review found zero confirmed product regressions.
