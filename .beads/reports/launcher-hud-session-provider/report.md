# Bind HUD Presenters to Approved Sessions

The Manager can now choose a HUD presenter from the admitted command's frozen snapshot and owner. The factory runs once per session. Its result also controls menu HUD availability. An explicit `undefined` result keeps presentation unavailable; omitting the factory preserves the existing presenter.

This supplies the command identity needed for a narrowly pinned first-party HUD check. The Main proof mode and native HUD capture remain pending. No presentation exception or permission was added in this change, and no visible HUD acceptance is claimed.

The two new tests first failed because the factory was never called. They then passed through the actual first-party SDK child. The final three-file cohort passed **18 tests, zero failures and zero skips**; project TypeScript passed. The original test process tree retired through its owned watcher. Root and independent review applied all three references and found **0 confirmed findings**.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=4 tests/user-raycast-hud-provider.test.ts tests/user-raycast-hud-runtime.test.ts tests/user-raycast-hud-close-runtime.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

The fixture's initial calculated digest was incorrect. Root verified its two files with the real `readFiles` and `digestFiles` implementation, corrected the digest to `5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b`, and captured the behavioral failure afterward. The earlier digest assertion failure is a fixture preparation error, not the feature regression.

The fixture files contain only an immutable no-view command calling `await showHUD('Owned HUD Fixture')`. The selected presenter remains a trusted Host provider. Renderer and extension-message authority is unchanged. The HUD parent and the full 37-group, 131-clause goal remain open, with exactly three exclusions and six adjacent controls.
