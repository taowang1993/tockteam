# Secure WebSocket Characterization

Test checkpoint: `5ef46e64623debea74608d5343dd0a8b12662f82`. Beads: `tockteam-qwzg.8.39`. The existing selected-command Node runtime now has finite WSS evidence. **No production runtime or dependency changed**, and no production RED is claimed: the new cases passed on the existing implementation. Full compatibility remains incomplete.

The actual first-party command first fails to open a self-signed WSS peer, with an error and unclean close 1006 before HTTP upgrade. The same live listener then accepts the connection after the command adds the fixture public CA to its own existing default CA list. Exactly **32,768 bytes** round-trip through masked client frames and two response fragments; SHA-256 is `a850e88e10926ff85b80440d83243a43de7b6b56e073713d93764c6a95c70c18`. The clean close is 1000 with reason `fixture-finished`. A fresh command child still refuses the certificate. Retiring a selected view closes its held encrypted peer with one incoming end/close and **zero timeout assistance**, before server teardown.

The trust setup follows the pinned [Node 24.20 TLS contract](https://raw.githubusercontent.com/nodejs/node/v24.20.0/doc/api/tls.md): changing default CAs affects the current thread and does not invalidate prior cached sessions. The fixture exercises the [built-in global WebSocket](https://raw.githubusercontent.com/nodejs/node/v24.20.0/doc/api/globals.md), without a production transport shim. No cached-session revocation claim follows. Only public certificates enter command assets; keys remain in the parent fixture and are removed by its teardown.

The helper passed **4/4**, the parent network-family selection passed **8/8**, and independent review passed **4/4**, all with no skips/failures and exit 0. Counts overlap. Type checking exited **0**. All three review references were applied; independent source review found **0 issues**. Exact commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-node-wss-parent-20261020-a --test --test-concurrency=2 --test-timeout=40000 tests/user-raycast-node-tls.test.ts tests/user-raycast-node-websocket.test.ts tests/user-raycast-node-dgram.test.ts tests/user-raycast-node-network-retirement.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-node-wss-independent-20261020-a --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-node-websocket.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-node-wss-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

Total confirmed findings: **1**, fixed. No production bug was found.

1. **[P3] Draft custody receipt transcribed the wrong temporary-root paths.** The five path observations in receipt A did not identify the actual launched fixtures, so they could not prove their absence. Affected path: `/tmp/raycast-node-wss-helper-custody-20261020-a.json`. Fixed in receipt B: exact paths were extracted programmatically from the successful log and freshly checked absent. Parent compared all five paths and artifact hashes. Receipt A is retained only as rejected historical metadata; its root observations are not used.

The JSON proof pins the committed test, relevant unchanged inputs, independent pre-run inputs and all final logs/receipts. Parent verified **19 exact fixture roots absent**, extracted directly from the three successful logs. Parent and independent wrapper/root/group checks were each performed once; helper process custody is an earlier empty ps snapshot. Fixture-owned process checks were not repeated by parent. The corrected B receipt supersedes A’s invalid path observations; no test or PID probe was repeated to repair that metadata.

Only owned loopback servers and temporary first-party fixtures were used. No system trust store, Keychain, insecure TLS flag, outside service, native effect, installed/profile mutation or push was used. This test-only change has no screenshot or Electron restart requirement. Broader TLS/network/resource limits, real commands, the two unanswered policy choices, generic Main OAuth, native-menu SVG and final full-root/build/stage/notices/native/installed/human gates remain open. The full 37-group goal is not complete.
