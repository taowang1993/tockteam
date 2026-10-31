# Full-Size Hash Measurement Launch Pre-Review

Date: 2026-11-01

## Result

**Confirmed launch blockers: 0.** The pinned creator/driver chain is statically consistent with the separately reviewed measurement and native boundaries. All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. This is a bounded prelaunch review, not authorization or evidence that the full corpus was allocated or timed. At review time the new full-size owner locator was absent; no new 64-job owner, corpus, addon load, or measurement phase had run.

## Launch Boundary and Fences

- The creator accepts only the staged Node 24.20.0 with the required Node ABI and cleared `NODE_OPTIONS`, `NODE_PATH`, and `ELECTRON_RUN_AS_NODE`. It checks the fixed execution/source Git heads and clean repository state, and verifies the earlier private owner/module and its 89 passing boundary checks by pinned owner, file, directory, Node, SDK, and tool identities. It does not modify the prior run.
- Before creating a fresh owner, the creator takes a new resource preflight reading `process.availableMemory()`, `process.constrainedMemory()`, `os.freemem()`, `os.totalmem()`, and RSS. It records that reading exclusively; if any floor fails, it stops before owner creation or allocation. Zero constrained memory is recorded as unknown, not as reserved capacity. The saved availability snapshot is context only; it cannot substitute for this preflight.
- If the preflight passes, the creator makes one new mode-0700 work root, copies each exact pinned proof input into its frozen directory, verifies each copied hash, and copies the exact already-compiled module after checking the prior root and module identity. The owner records the source/dist/Node/C++/SDK pins and reuse provenance. Inputs are checked again before the measurement driver proceeds.
- The supervised child is launched with the fixed Node binary and original `HOME` preserved, with Node preload variables absent. Its environment uses a fresh identity-checked temporary directory and a bounded PATH. It waits for the parent supervisor's PID/phase/Node/driver handshake, rereads the owner and proof pins before and after measurement, and rejects root, prior-root, Git, ABI, module, or input changes. The driver loads only the exact copied experimental CPU addon; it does not launch the desktop app, Electron, an extension, installer/provider flows, or GUI code.
- The reused supervisor has a bounded phase deadline, captured child handle and close wait, fresh identity-bound process observations, actual-handle root termination, and guarded observed-descendant cleanup. It preserves the original `HOME`, watches for a newly appearing `SecurityAgent`, and removes only its own verified temporary root after process cleanup succeeds. This code is unchanged from the previously reviewed supervisor/custody implementation. No saved PID or process-group query was made for this review.

## Measurement and Recovery Limits

- The pinned policy limits the workload to 64 distinct resident jobs, 128 files/job, eight jobs/batch, three balanced samples of Node/OpenSSL, native one-thread, and native four-thread hashing. It keeps the prior material-gain gate unchanged: native-four median at most 60% of Node, every paired sample faster, and no native-four batch over 50 ms. Memory floors and the 2 GiB RSS ceiling are checked before owner creation, before allocation, after fixture creation and parity, and before/after each method.
- Checkpoint writes are synchronous, exclusive, mode 0600, limited to 100 files and 512 KiB each, and `fsync`ed before the measurement proceeds. Call/batch timings exclude checkpoint I/O; method wall time includes checkpoints between batches. Catchable errors produce an incomplete result and retain earlier partial rows. A hard process exit may lose the active batch or leave the newest checkpoint incomplete; earlier checkpoint files are the durability boundary. No such abrupt-exit guarantee should be represented as a complete measurement.
- The parent's controlled run of the pinned measurement source passed eight scenarios with exit 0 and a 65-byte fixture. It exercised only synthetic control flow: preallocation and post-fixture resource refusals, parity mismatch, mock native failure, after-method resource refusal, a stubbed successful path, and ordinary/terminal checkpoint failures. All actual workload, digest, native, resource, and clock dependencies were stubbed. This is useful control-flow evidence, not a large-allocation, actual checkpoint-filesystem, digest-parity, native-worker, or performance result.

The exact control command from the receipt is `/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u ELECTRON_RUN_AS_NODE NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/parallel-hash-full-control-checks.mjs`. Its stdout is preserved inside the pinned JSON receipt; no separate raw log was supplied.

## Scope and Remaining Evidence

The planned result can establish only resident synthetic SHA-256 throughput for this exact bounded workload and machine snapshot. It cannot establish filesystem read/verification cost, restore latency, menu performance, installed-app behavior, native menu integration, GUI behavior, or product speedup. The existing 735.324 ms observation remains unchanged; the prior 128 MiB run and declined 1 GiB attempt remain separate. Product integration and the broader task remain incomplete.

The memory policy and dynamic-counter limitations are documented with exact Node/Darwin sources in [the availability review](parallel-hash-available-memory-pre-review.md). The 64-job measurement details and their pins are in [the measurement review](parallel-hash-full-measure-pre-review.md).

## Pins

- Decision: `work/parallel-hash-full-decision.json`, SHA-256 `e2d72d1fe83741c7d8dbbdbec9daf18be92045f389431d3c880ad211a2ee3460`.
- Owner creator: `work/parallel-hash-full-create-owner.mjs`, SHA-256 `a5fbb325f7135e239aa2bb937318be6f524f212f0b3768c0bb3d944fa50622eb`.
- Measurement driver: `work/parallel-hash-full-driver.mjs`, SHA-256 `ba0258aaca725b2479590a225a37ba71fc84ef65a1cffcf04ca8095146c36c69`.
- Measurement function: `work/parallel-hash-full-measure.mjs`, SHA-256 `409617da63b1332f36bd6479dfd401dcef3f9d2a74b6795e6191e6f2cb608db1`.
- Stub control harness: `work/parallel-hash-full-control-checks.mjs`, SHA-256 `8dd3358f6df8eaed9d19d66f8ee86a72620727dbdbf2e5f100822ddeb1c5884e`.
- Stub control receipt: `work/parallel-hash-full-control-checks-result.json`, SHA-256 `3af9c6608b61d8729a0dffa046ea47cfee6defe7408e476fe54d7988c2c4e403`.
- Workload helper: `work/parallel-hash-workload.mjs`, SHA-256 `b06debac90da0e57de715722d8040cabecee8858274720533d40d479350ec000`.
- Native source: `work/parallel-hash.cc`, SHA-256 `63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad`.
- Supervisor: `work/parallel-hash-supervisor.mjs`, SHA-256 `4a35b6110bc9238f6e80d1604d8e9f4e468c46bd7596efcfef34535c15ee3dc6`.
- Input verifier: `work/parallel-hash-inputs.mjs`, SHA-256 `98c971999a006732030b8b3ba37ff1d675978adae0df950a156988b0fa5aaffc`.
- Shared process custody helper: `work/current-compatibility-build-process-custody.mjs`, SHA-256 `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41`.
- Measurement pre-review: `work/parallel-hash-full-measure-pre-review.md`, SHA-256 `079e9400b2d2c1057e5e407aaeee754b6a4c68d28a2b2d91dc373693b24ace40`.
- Memory review: `work/parallel-hash-available-memory-pre-review.md`, SHA-256 `515ecaacdcd4493e0f2cd3350b33586588e78632ebb314051f9b98ec07a085db`.
