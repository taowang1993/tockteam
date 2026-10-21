# Independent OAuth in Desktop Main

Source: `8c31837812019c487ed03299edd36cc46c752f76`. This closes finite source child `tockteam-qwzg.6.7`. It does not complete the full handoff goal or approve a real login. Tinycast remains the pinned behavior reference, with the user-approved exception that TockTeam leaves Raycast sign-in links alone.

Desktop now connects the existing generic PKCE channel to explicit Host-owned public registrations and a current-owner browser presenter. Each entry pins installation, extension, digest and provider. Missing or invalid configuration stays unavailable. The callback, S256 identity and current session are checked before presentation, and currentness is checked after the opener settles. Existing encrypted token storage and cancellation/uninstall custody remain in place. Setup details are in `.agents/references/tocklauncher.md`; no provider/client/redirect is inferred or silently substituted.

A real first-party child produced behavioral RED before the production edit. Final-current verification passed31focused tests,367tests in all62affected Main-bound fixture consumers,31independent overlapping tests and two static source/provenance matrix tests. An earlier seven-file OAuth selection passed87tests before the final equivalent fixture typing repair. Counts overlap and are not additive. Final typecheck passed. All three review references were applied;0confirmed production findings and0remaining findings. Exact commands, source pins, failed attempts, logs and terminal cleanup receipts are embedded in the [proof](2026-10-21-raycast-oauth-host.json).

`.stage/node-runtime/bin/node --test tests/user-raycast-oauth-host-main.test.ts tests/user-raycast-oauth-host.test.ts tests/user-raycast-oauth-registration-runtime.test.ts`

`.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit`

Total confirmed development findings:3, all fixed.

1. **P2 — Legacy fixture presenter inheritance.** Impact: a registration-only test unintentionally used the new Main presenter. Path: `tests/fixtures/user-raycast-command-owner.ts`. Fixed by isolating that legacy override while new raw-config tests retain the actual Main presenter; unchanged runtime and final suites pass.
2. **P3 — Fixture option typing.** Impact: the fixture refactor lost callback context and then attempted to delete a readonly property. Path: `tests/fixtures/user-raycast-command-owner.ts`. Fixed with explicit options typing and destructuring; final noEmit passed.
3. **P3 — Cross-realm assertion.** Impact: the fake opener rejected a correct options object because of its VM prototype. Path: `tests/user-raycast-oauth-host-main.test.ts`. Fixed with own-key/value assertions; the fake callback completes.

Two setup-only attempts did not launch test roots: the legacy runner rejected one label, and a later command named a nonexistent test file while the wrapper was hashing inputs. These are not behavioral RED or product bugs. Other bounded runs recorded unchanged selected inputs and one terminal wrapper/root/group check; fixtures retired their owned children and private roots. No old identifiers were probed.

No real browser, provider/account, Keychain, product native module, GUI, root build/stage, installed app or user profile was used. The static matrix verifies15pinned command records and source blobs without running them. It is not boot/render/action/effect acceptance. A real provider registration/login/cleanup, guarded Desktop/native/accessibility/installed evidence, final packaging/notices, two earlier behavior decisions and human acceptance remain open. Source changes require a later build and Electron restart; restarting the old installed app will not include them.
