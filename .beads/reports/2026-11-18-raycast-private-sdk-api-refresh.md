# Private SDK API Refresh and Child Check

**Status:** Private package refresh and the separate packaged Node-child check passed with cleanup verified. This is a finite SDK API proof, not installed or packaged Main acceptance.

## Package Refresh

A fresh private copy of inherited signed gold was prepared using source checkpoint `9cd4a8013388cc81600b4acf0247649bda323738`. The refresh changed only the unpacked first-party member `dist/user-raycast/api.mjs` in the ASAR; its output is 202,219 bytes (SHA-256 `867ba530cb8ebb62c18bcd09e768dccb3258afdaf2200ba5e06297c848d5a3a2`). The original packed payload remained byte-for-byte preserved (SHA-256 `25c3c97b6d18ca58c6def05b6dca28dc2ae7e1b2c87e0399e36ac1faa96d6e5c`). The five physical bundle changes were the API file, ASAR archive/header, `Info.plist` integrity, executable signature metadata, and `CodeResources`.

Signature verification and bounded static asset/notice inspection passed. Source and shared outputs remained unchanged; all 10 inner actor groups and the outer process group retired. The refresh used the pinned local Node runtime and first-party build helper, with no official Raycast SDK tools or native compilation. The app was not installed or launched.

## Packaged Node-Child Check

The refreshed API and child were copied from the private packaged app and their byte counts and hashes matched the package. The packaged Node runtime launched one actual command child under the current source Manager. Its call to `openCommandPreferences` reached the fake Host provider with owner webContents 901 and the exact command origin (command `run`, digest `7844684130256ff7d634c69e706cfbf06a1c1b48f5e1daeca33bbdc97de343b8`, session `8b19b65d-9af5-4658-9840-9a3a490de1c9`, no-view, user-initiated). The marker stayed absent while the provider promise was held and the command completed successfully after it resolved. The child outcome succeeded; the fixture was removed, package and protected inputs remained stable, and the child plus outer harness groups retired with zero security observations.

The packaged Main was not used. This check establishes the refreshed SDK API in the real packaged Node child with a fake provider; it does not establish packaged Main, Electron, GUI, native effects, or installed behavior.

## Preserved Failed Attempt and Provenance

The first child attempt (handle 42601) failed after a 10-second provider wait timeout. Its child group was retired and cleanup passed, but the provider was not called and that attempt retained no messages; the cause is unconfirmed. A later diagnostic run changed message retention and condition waiting, not package or fixture behavior, and passed. The first failure remains preserved as a separate result; neither run establishes a source defect or a fixed timing defect.

The refreshed API is current at `9cd4a8013388cc81600b4acf0247649bda323738`; the package, Main, and other runtime content are inherited from signed gold, so `wholeAppBuiltFromCurrentSource` remains false. No ledger clause or status is changed. This does not close the Shared SDK family, command-launch/inter-extension work, all 37 groups and 131 clauses, or the overall compatibility goal.

## Review Findings

Three confirmed findings: two fixed source issues and one accepted cosmetic issue in a consumed private input. Zero shipping-source or acceptance blockers remain.

1. **P2 — Output allocation bound.** [The archive helper](/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs) could allocate beyond its 256 MiB archive limit before refusing. It now rejects an oversized rewritten archive before allocating it; a failing allocation regression passed after the fix.
2. **P2 — Integrity block expansion.** [The archive helper](/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs) could perform excessive hashing and allocation for tiny integrity blocks. It now requires the pinned ASAR 4 MiB block size before hashing blocks; a small-block regression failed before the fix and passes now.
3. **P3 — Unused diagnostic deferred.** [The completed private child harness](/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/sdk-api-child-diagnostic.noindex-qAGyUX/package-sdk-child-check.ts:107) retains an unused `started` deferred, adding redundant test bookkeeping. Its hash-pinned input remains unchanged as historical evidence; it is not maintained or shipped code and does not block this finite proof.

Exact artifact pins and inherited provenance are in the [machine-readable proof](2026-11-18-raycast-private-sdk-api-refresh.json).
