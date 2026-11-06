# Private Descriptor Cache Adapter: Functional Feasibility

The isolated adapter passed its functional check. It rejected 28 calls, accepted one command on its caller-owned file, preserved the expected file bytes and closed every test descriptor. This is a private API feasibility result. It does not establish a saved-menu speed improvement or an effect on filesystem caching.

## Actual Results

| Check | Recorded Result |
| --- | --- |
| Runtime | Staged Node v24.20.0, arm64, ABI137; Node-API8 module |
| Compilation | One invocation, exit status 0; empty stdout and stderr |
| Functional continuation | Actual retained tool session 97208 exited0 and is retired |
| Calls | 22 argument refusals + 6 descriptor refusals + 1 accepted command = 29 |
| Diagnostics | One reported attempt and acceptance; zero unknown policy states or object coercions |
| Data | Two files of 4,096 bytes; 8,192 bytes total |
| Verification order | A read/write/read verified after the accepted call; B verified before it |
| Resource snapshots | All four functional-run rows passed the unchanged floors |
| Cleanup | Three owned descriptors closed; two files and their fixture directory removed |
| Retained artifacts | Original compiled module/dependency file; empty private runtime02 directory |

Argument checks cover arity, numeric FD type/range, unsigned lossless BigInts and refusal without invoking object coercion or proxy traps. Descriptor refusals cover mismatched device/inode, another owned file, mode0700, a directory and the just-closed owned FD. The accepted call returned undefined and preserved its immediate pre/post file metadata. The caller then verified A's data, wrote the same bytes and verified them again.

The module exports one synchronous function, `applyNoCache(fd, expectedDev, expectedIno)`. It validates a regular, current-UID, mode0600, single-link file before calling `fcntl(fd, F_NOCACHE, 1)`. It does not open, close or retain a descriptor or perform file-data I/O. `policyCallAccepted` reports an observed successful command return; it is not a cache-behavior or rollback assertion. Apple's command is documented separately from the global file-cache operation. [Apple fcntl manual](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man2/fcntl.2.html).

## Preserved First Failure

Run01 remains a strict failure. Compilation exited0, but the consumer's exact dependency list omitted Apple's `SDKSettings.json`. The guard stopped before native loading, fixture creation or any adapter call. Its result remains `pass:false`; no functional success is inferred from that run.

The continuation reconciled the six compiler-declared prerequisites, admitted the root-owned SDK settings under the selected trusted SDK, authenticated the exact existing module, and used a fresh data root. It made **zero compiler invocations**. The settings pin was admitted after compilation, with a ctime predating it; this is not a fully pre-pinned SDK or hermetic-build claim.

The compiled module is 51,536 bytes/SHA-256 `ed4457ed0e82d10a511e2a751c1f8bb9aa3d25e3056de62d2c688405b0d56cc4`. Current C++ source is 6,138 bytes/`6243efbe3ca610cb5a5ec5bdc299f3cba7478a150d083dd6aead241b689c958b`. The dependency receipt is 612 bytes/`f293336e72125fa349fe7aedbea65e6ef474f1624c36501acc9fa72863e16ade`.

## Review and Practical Limits

Root and independent reviews applied simplification, security/hardening and performance perspectives. A misleading diagnostic name and four controller-reporting issues were corrected before accepted execution. The revised launch review had zero material findings; an independent saved-data check confirms the counts. Its requested terminal shorthand was corrected to the actual `descriptor-cache-adapter-functional-terminal-02.json` receipt. The initial missing-function check was scaffolding only, not native correctness or a production regression.

Caller-supplied device/inode values detect mismatch; they do not establish creator custody, protect against another thread closing/reusing the FD, or create a same-user filesystem sandbox. This check used newly created descriptors serially. Resource rows are estimates of the host and functional Node process; compiler peak RSS and a whole-system actor census were not measured. The actual own tool terminal was observed, and no retired process/session was queried.

This does not prove cache avoidance, cold physical reads, a memory-refusal cause or reduction, full fixture/open-path coverage, Electron compatibility, production integration or a performance gain. The historical 735.324 ms Node event-loop gap remains unresolved. The original full-setup memory refusal and resident-test failure remain failed; no full comparison or automatic retry occurred.

Product source, the canonical reader, original hash addon and existing full comparison driver/witness were unchanged. The full native matrix and full 37-group/131-clause objective, exactly three exclusions and approved extras remain open.

## Evidence

- `receipts/functional-result-02.json`:6519B/SHA `0c9f809fcefff337ae2031755e5b5533f0b086ea7c5e7f05dc4b7dbbb02e7fe7`.
- `receipts/functional-terminal-02.json`:3127B/SHA `d24101fde11c1ab545e72d1575954ace96935144a9e5bf5416fd5f08014c5cc9`.
- `receipts/root-admission-02.json`:2192B/SHA `1c59bad04d8e8662139d3073b0d56398cc2b6d2f1ae0797b34ed3bb5e8d5c209`.
- `receipts/first-result.json`:5343B/SHA `70bdd96e52c0c43a2fcedc89d7ec3a6d308e891ce2093b0e00a593be2f133d0a`.
- `reviews/functional-only-independent.json`:4107B/SHA `74b095a8c5d7faf91a052b57b66c72f80dc8e13b4b2fdba8e1a1afab8a691b3a`.
- Current source, both exact drivers/scopes, compiler output, dependency receipt, compiled module and saved-data check are retained alongside the report.

Before fixture integration, a separate source/design proposal must select its treatment, cover all explicit/implicit setup and comparison opens, preserve the mutation witness and Promise/error/close custody, and define equal comparator/cache-warmth conditions. No integration, native rerun or large setup/comparison is authorized by this finite result.
