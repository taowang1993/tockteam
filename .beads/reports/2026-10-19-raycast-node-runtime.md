# Real Node I/O and Owned Cleanup

The existing extension runner now has focused behavior proof for representative real-Node I/O. **No production code changed.** A first-party selected command exercises file streams, loopback HTTP/TCP, WebAssembly and a child-created descendant through the actual installer and Manager.

Source checkpoint: `931fa025f25f727128e556379dcb8bc1d3363f25`. Beads: `tockteam-qwzg.8.29`. Proof: `.beads/reports/2026-10-19-raycast-node-runtime.json`. Test SHA-256: `a699fcdff7c91fb7c731e2836dd1f0ae04e45816323f2ce003dc47b91f77dbc7`.

Total confirmed production findings: **0**. This is characterization of existing behavior, so no artificial failing-production check is claimed. Parent fixed draft-fixture path/PID/cleanup/receipt problems before execution; independent review applied all three references and found no blocking issue at the final test hash.

- File streams transfer 11 exact binary bytes with 3-byte high-water marks and at least 4 Transform chunks. Source/destination closure and missing-file ENOENT with both failed-pipeline streams closed are asserted.
- The actual command fetches chunked HTTP from a parent-owned 127.0.0.1 fixture, writes the exact bytes through Readable.fromWeb/pipeline, aborts a held response and verifies both AbortError and response closure. A real child TCP socket receives the exact echo bytes from another owned loopback fixture.
- An independently written WebAssembly add function computes 42 through compile/instantiate, compileStreaming and instantiateStreaming. The empty-module/class-only shortcut is not used.
- A view command starts one nondetached Node descendant from its mounted effect. Two separated stdin writes receive ordered ACKs. Actual PID/PPID/PGID checks establish membership in the Manager group. Normal Manager.close must stop both processes; ESRCH and a later unchanged bounded heartbeat are checked before fixture removal. Emergency killing cannot make a normal-cleanup assertion pass.

Parent initial characterization: **2/2**, explicit exit 0. Parent related lifecycle selection: **37/37**,0 failed/cancelled/skipped, including the new 2. Independent final characterization: **2/2**, explicit exit 0. Counts overlap. Staged direct TypeScript compiler exited 0. Parent verified Node 24.20.0 / SQLite 3.53.4 before and after; the independent run invoked that same path but did not separately record versions.

The broader selection's complete passing terminal summary and stopped wrapper/root were retained, but its PTY exit receipt was not. Its JSON exitCode stays null; no inferred exit0 is claimed. The initial and independent focused checks and compiler have explicit successful completion receipts.

Exact commands (each through the recorded `/tmp/tockteam-raycast-swatch-run.mjs` wrapper):

```sh
.stage/node-runtime/bin/node --test --test-timeout=30000 tests/user-raycast-node-runtime.test.ts
.stage/node-runtime/bin/node --test --test-timeout=30000 tests/user-raycast-node-runtime.test.ts tests/user-raycast-runtime.test.ts tests/user-raycast-native-context.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-command-target-runtime.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

All four wrapper/root groups, **68** unique reported command groups and **3** new reported descendants were checked stopped. All **six** exact new fixture roots are absent after mode/dev/ino-checked normal cleanup. The new tests assert unused native providers and no fallback cleanup occurred. This is not an every-started-PID journal for the inherited suite.

All 370 prior source pins remain unchanged; adding the new test yields 371 current pins. No graph rebuild or React Doctor was repeated for this test-only change. No root product build/stage, installed smoke/update, GUI/screenshot, actual native/account/clipboard/Keychain/input action, third-party command, worktree or push occurred. The installed application is unchanged.

WebSocket, TLS, datagrams/mDNS, broader streaming/backpressure/descriptor cases, detached/escaped descendants, long-running/large workloads, real-command compatibility and final Desktop/installed/human acceptance remain open. The full 37-group inventory's 11 confirmed implementation gaps are unchanged. The full goal and behavioral requirement audit remain incomplete.
