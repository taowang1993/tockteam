# Raycast Owned Node Network Characterization

Source checkpoint: `b22b4b9a908f1d624b1ad95985a253b552b9fc9d`. Beads: `tockteam-qwzg.8.36`. This test-only checkpoint exercises the existing selected first-party command through the actual installer and Manager. It changes no production runtime, dependencies or product behavior. The full 37-group compatibility goal, requirement audit, native and installed acceptance remain incomplete.

Six focused tests pass; the related selection passes 43 tests; independent review repeats the six tests successfully. All have exit 0, no skips, cancellations or failures. The type check exits 0. Counts overlap and are not additive. The JSON proof pins all five new files and 12 historical/final command receipts. The 449 earlier ledger pins remain unchanged; the ledger now has 454 current pins.

## Measured Behavior

- TLS: the actual child exchanges seven exact binary bytes using the fixture CA; absent trust and a wrong hostname fail with the expected Node errors. The observed successful protocol is TLSv1.3. Only numeric loopback addresses are contacted; no outside DNS or account service is involved.
- HTTPS: exactly 2,097,152 bytes match SHA-256 `ef0069aea8ac485d4af08e1814f9ce03a22851c231c32313a95e9b4fe5dfc68b`. The fixture observes 32 backpressure/drain cycles. Aborting a held response produces AbortError and closes its peer.
- WebSocket: the built-in Node global sends 32,768 binary bytes as a masked client frame; the independent peer returns two fragments, which reassemble to exact bytes. The normal close code/reason/clean state and HTTP403 refusal error/abnormal close are checked. A selected view owner closes its active peer before the fixture timeout; an observed end plus close and zero timeouts are required.
- UDP: 8,192 exact binary bytes round-trip on loopback, with source address/port, close event and post-close error checked. Closing a selected view releases its exact bound UDP port for a parent-owned rebind.
- Owner lifetime: a ready List view keeps direct TLS and held HTTPS connections open together. Manager.close must retire the child before both peers and the held response are asserted closed. Server teardown happens afterward.

The expected trust, global WebSocket and datagram APIs were checked against the official pinned [Node TLS](https://raw.githubusercontent.com/nodejs/node/v24.20.0/doc/api/tls.md), [globals](https://raw.githubusercontent.com/nodejs/node/v24.20.0/doc/api/globals.md) and [datagram](https://raw.githubusercontent.com/nodejs/node/v24.20.0/doc/api/dgram.md) documentation. The small independent WebSocket peer uses the handshake and framing defined by [RFC6455](https://www.rfc-editor.org/rfc/rfc6455). These references establish expected contracts; the measured results come from the actual first-party command fixtures.

## Verification

The final four-file command was:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-node-network-focused-20261019 --test --test-concurrency=4 --test-timeout=40000 --test-reporter=spec tests/user-raycast-node-tls.test.ts tests/user-raycast-node-websocket.test.ts tests/user-raycast-node-dgram.test.ts tests/user-raycast-node-network-retirement.test.ts
```

The related command uses label `raycast-node-network-related-20261019` and additionally selects `tests/user-raycast-node-runtime.test.ts`, `tests/user-raycast-runtime.test.ts`, `tests/user-raycast-native-context.test.ts`, `tests/user-raycast-command-owner-runtime.test.ts` and `tests/user-raycast-command-target-runtime.test.ts`. Its exact arguments and hashes are in the JSON proof. The independent label is `raycast-node-network-independent-20261019`.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-node-network-typecheck-20261019 node_modules/typescript/bin/tsc --noEmit
```

Pinned runtime: Node24.20.0, SQLite3.53.4; binary SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The parent checked these before and after execution. There was no production behavioral RED: the existing real Node implementation already supports these finite cases. The small fixture cleanup repair was reviewed and exercised through normal cleanup; forced certificate-stop refusal was not injected.

## Review

Total confirmed findings: **2**, both fixed before the final checks. Remaining confirmed findings: **0**. Both concern test evidence, with no production network defect found. Parent and independent reviewer applied all three mandatory review references: simplification, security/hardening and performance.

1. **P2 — Retain Certificate Process Cleanup Custody.** A failure in local certificate-process retirement could leave its PID outside fixture-owned cleanup and allow deletion of its private root. Affected path: `tests/fixtures/user-raycast-node-network.ts`, `networkCertificate`. Fixed by registering an idempotent retirement cleanup immediately after spawn, before waiting for certificate generation; the after-hook retries and refuses root deletion after any cleanup rejection. Final normal cleanup passes; forced refusal remains untested.
2. **P2 — Reject Timeout-Assisted WebSocket Retirement Proof.** The initial peer could remain half-open until its own ten-second idle timeout, satisfying a close assertion without proving timely peer disappearance. Affected path: `tests/user-raycast-node-websocket.test.ts`, `websocketPeer`. Fixed by recording the incoming end, explicitly finishing the peer half-close, and requiring zero fixture timeouts. Final owner-retirement case completes in about 0.3 seconds and independent verification passes.

## Draft Failures and Cleanup

Historical receipts are retained separately from final proof. The first TLS fixture failed its expected private-key permission check; it now chmods the key to0600 within a0700 private root. The first32KiB UDP send returned host EMSGSIZE; the final fixture characterizes8KiB and makes no32KiB-support or product-bug claim. Two UDP draft teardown failures called operations on an already-closed probe and were corrected. The first TLS/HTTPS view test assumed a ready update had already arrived; it now waits for the normal ready/patch projection. These are fixture setup/observation corrections, not fabricated production RED checks.

Three failed-run private roots were preserved, then removed only after their owning agents verified exact device/inode, directory/non-symlink/mode0700 identity and positive/negative PID ESRCH. Their identities are in the JSON proof. The original TLS/HTTPS failed-run cleanup-hook rejection detail was not emitted and cannot be recovered; no cause is invented.

Final audit confirms **128 recorded process identities**, with **256 positive/negative zero-signal checks** returning ESRCH, and **32 recorded private fixture roots absent**. This includes all 12 wrapper/root receipts, reported command/certificate groups and the related stdin descendant. A complete per-launch descendant journal is unavailable; recorded groups and identities are the stated evidence. No earlier saved-checkpoint PIDs were re-signaled. No OS signal mutation was needed during this audit.

Certificate generation uses fixed `/usr/bin/openssl` with one-day fixture-only trust. Private keys stay in the private parent fixture; only public certificates are copied to child assets. Keys/certificates and every successful fixture are removed. No system trust store, Keychain, global insecure TLS setting, GUI, native effect, real clipboard, focus/input/AX, product build/stage/install, worktree or push was used. Related pre-existing tests use controlled first-party fake native providers.

## Remaining Scope

WSS/custom WebSocket trust, a broader TLS matrix, multicast/mDNS, DNS/LAN, descriptor exhaustion, detached/escaped descendants and larger/long-running protocols remain open. Finite HTTPS backpressure does not prove throughput, aggregate memory or hard caller/shutdown bounds. These tests preserve the working real Node runtime and do not import Tinycast runtime limits.

The pinned third-party command matrix, full product composition/build/stage, guarded native Desktop, permitted installed smoke, licensing/notices and human acceptance remain open alongside the other 37-group source gaps. This checkpoint closes only the finite first-party network characterization task. No screenshot is applicable to this test-only change, and the installed app is unchanged. Restart Electron after a later approved build/install of user-visible changes.
