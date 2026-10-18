# Recovery Preparation Review

Status: the four offline preparation findings remain fixed/tested within P1/P1d scope, with failures preserved. Under direct human authorization and transferred custody, `01a10f51` completed six comparison sets/seven images and published the targeted Gallery update. Parent read-only integrity verification and offline 8/8 tests passed; producer visual-review retention limits and pending human review are recorded below. Capture-source-post-fence custody is released; Raycast B1, broader source/native/SDK/installed acceptance and Git authority are not released.

## Evidence and Scope

Reviewed P0 return, birth record, actual broker response and independent closure record, the complete private entry/driver texts, and the frozen shared capture utility. Fresh parent digests matched the private entry (`bc4670fc…`) and driver (`c8915c32…`). Simplification, security/hardening and performance review references were applied.

The worker reports 7,618 input tuples, 26 build outputs, 9 reused targets and 13 metafiles checked with zero mismatches. Its official 1,413-byte comparison fixture remains SHA-256 `6792ccbb22b31fbd55abf417995c5dd0975dd570f4cd7ab8cca4eaa6fb8b84d2`. Shared helper/test custody, CSS, the current DSH pin and runtime marker matched. Parent review inspected the proof structure and bound result; it did not independently repeat all 7,618 filesystem comparisons.

Measured donor: 203,582 files, 36,526 directories, 15,130 links, 2,424,051,692 logical bytes and 2,992,332,800 stat-block allocated bytes. A parent metadata check confirmed all recorded links are relative. The reported 6,267,033,580-byte current-plus-copy projection is an estimate, not an enforceable allocation bound or available-space proof. No copy occurred.

The current tested FS target used owner `d7c76924-dd76-49e3-98c0-4ea76c70ac7b` / PID `93754`, matching the frozen System/runner revisions. Receipt `cc82f134-efb4-4bfe-87a2-c6778d0af49a` records root/group `96726`, matching birth identity, HTTP 200/code 0, stopped cleanup and no remaining known processes. Post-return inspection independently found the target and carrier `96723` absent. One explicitly permitted metadata collector returned normally and confirmed historical inspector `95915` absent. Carrier evidence is ordinary tool terminal evidence, not a fabricated System-v2 receipt.

The reported work/closure intervals are 13,875/52,704 ms from a Node-time-origin-minus-five-seconds proxy. The earlier outer exec startup was not independently timestamped. Accept the actual target's outside-owner receipt and observed closure; do not claim the proxy independently proves exact first-carrier birth or extend its closed clock. No GUI/native-window, SDK-wide, installed/release or human acceptance follows.

## Confirmed Findings: 4

These are corrections to an inert private harness, not confirmed product bugs or observed runtime failures. Ranked by consequence. All four fixes passed P1/P1d offline checks. This four-finding count describes the earlier offline preparation review; the later scoped capture/publication result does not retroactively broaden those checks.

1. **[P2] The corrected entry check rejects macOS's real temporary-path alias.** Affected path: `/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1/input-witness.mjs`, `verifyEntry`, called by the P1 driver. The supported runner realpath-resolves the selected entry, and bootstrap requires that canonical path; the entry records `import.meta.url` as `/private/tmp/...`. The driver supplies `/tmp/...` and the helper compares both evidence paths to that literal string. Impact: the correct isolated app would fail entry admission. Fix status: corrected in the new P1d helper by canonicalizing only the selected existing path before the two comparisons; actual root/hash/status checks are unchanged. Verification status: actual-file alias RED (4 passed/1 failed) became GREEN (5/5), and the unchanged original seven checks passed against the corrected helper. This is pure/synthetic entry evidence, not actual app admission.
2. **[P2] The driver expects fields absent from the supported launch result.** Affected path: `/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/capture.mjs`, initial `owned` assertions. `extended_display` returns `id`, `rootPid`, `display`, `cdp` and an expiry; this draft instead requires `cdpEndpoint`, `entry` and `ready`. Impact: an unmodified raw supported result cannot pass admission. Fix status: corrected to consume raw `cdp` and separately verify actual entry/status evidence; no invented fields on the raw receipt. Verification status: the pure raw-shape check passed in P1's 7/7 GREEN run and unchanged P1d rerun. Actual app admission remains separately held.
3. **[P2] The required raw compiled-byte witness cannot match this pinned loader's served bytes.** Affected path: the same driver's `clientWitness`, and its absent `approved-runtime-framing.json` prerequisite. The actual pinned `@deepseek-ai/dsh-client-modules/lib/index.js` (`a267ccad60db18009838626cf964d9022d9183f59a4be19330a9c447a0b0c8db`) strips terminal `sourceURL`/`sourceMappingURL` debug directives in `comboSource`, ensures a newline, and appends a semicolon/newline in `buildCombo`. Both copied clients have a terminal source-map directive. Registration is already `__ModuleLoader__.load` in their copied bytes; there is no guessed `define` wrapper. Impact: full raw-file substring equality would fail even for an authentic current resource. Fix status: parent-approved proof correction—preserve full raw file/map hashes, record only the exact pinned debug-directive normalization, extract the real registration framing, and witness every remaining executable byte in the actual owned-origin response. Do not claim the raw file loaded verbatim or preset runtime approval. Verification status: P1's normalized-byte, corruption, wrong-registration, wrong-origin and interior-versus-terminal directive checks passed. The static specification records full raw/map identities and exact removed trailer bytes. Actual loaded-resource observation remains unverified.
4. **[P2] Witness metadata would retain the complete resource URL.** Affected path: the same driver's `clientWitness` return and `result()` persistence. Frozen `witnessClient` returns `loadedUrl` verbatim; this draft does not scrub it before retaining the witness. Impact: query/hash/credential values could enter retained proof. No actual leak is claimed because the driver has not run. Fix status: the private witness now removes credentials/query/fragment while retaining origin/path; the shared helper stayed unchanged. Verification status: the P1 privacy regression passed; no real runtime URL or leak is claimed.

## P1 Offline Verification

Parent reviewed final worker receipts, exact TAP, independent closure, the helper/entry/driver/test/spec and canonical API evidence; fresh rehashes matched the bound artifacts. The earlier return snapshot still has pending flags and is not the final verification authority. The same immutable seven-case test first produced the prescribed meaningful RED (3 passed/4 failed against the legacy assumptions), then GREEN (7/7, exit 0, 37.7 ms). Both private entry/driver syntax checks exited 0. The single installed Playwright API-shape resolution matched P0 manifests/module bytes and made zero connections.

Exact test command (environment selects the legacy or corrected private helper):

```sh
P1_HELPER_FILE=/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1/input-witness.mjs /opt/homebrew/Cellar/node@24/24.21.0/bin/node --test /tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1/regression.test.mjs
```

All six target receipts identify current owner `d7c76924…` / `93754`, root equal to group, recorded births and stopped cleanup. Each had an independent post-return check; final target/carrier known-actor closure was empty. Added files were 58,974 bytes and total namespace 15,964,071 bytes, below their caps. Reported final closure was 67,367 ms from the disclosed approximate carrier boundary, not an independently timestamped outer exec birth.

Distinct `rawSha256`/`rawBytes`, `normalizedExecutable…` and `servedPayload…` names are accepted; no cosmetic renaming is needed. `actualRuntimeWitnessVerified` remains false. UTF-8 rejection, sourceURL variants and actual entry evidence were not separately tested in the original seven cases. No broad API/renderer/GUI/native-window/installed/human acceptance follows.

## P1 Release

Owner `01a10f51` may create only new `p1/` private files; P0 evidence/text stays immutable. Added data is capped at 512 KiB and the complete namespace at 16 MiB; control evidence remains capped at 1 MiB total. One fresh first-process/first-mutation window allows 180 seconds of work and 240 seconds to full closure. Current broker-v2 receipts bind actual sandbox targets; the ordinary metadata/HTTP carrier has a 210-second ceiling, and one 15-second metadata collector may close within the same window. No clock restart between steps or substitution of PID lists/local timers for target ownership.

Scope: minimal private input/witness helper, corrected inert entry/driver, one prescribed meaningful RED then GREEN pure regression check, syntax checks, and one canonical installed Playwright API-shape resolution through the frozen utility. This may import the frozen utility and that exact installed binding, but may not connect to CDP, create a browser/app/server, import product code, compile/build/install, copy the donor, prepare a fixture, alter shared/source/test/Gallery/Git paths, delegate, retry infrastructure failures or change protocol. Unexpected failures require retained evidence and a stopped handback.

P1 finished and stopped. A separately authorized **P1b offline-only** correction now preserves all P0/P1 files, writes only new `p1b/` data capped at 64 KiB while retaining the overall 16 MiB/control 1 MiB caps, and uses the same current-owner/180-second-work/240-second-closure rules. Scope is the canonical-entry-path fix, meaningful alias RED/GREEN, new helper/driver syntax and small optional UTF-8/sourceURL cases. No second Playwright resolution, product/app/CDP/copy/fixture/source/Gallery/Git work or infrastructure retry is granted. It must hand back and stop for parent review.

### P1b Execution Failure and Explicit Finish-Only Recovery

P1b setup exited 1 with `ReferenceError: selected is not defined` in its final console summary after writing the test/fence/birth files. Those names exist only inside its test-source string, not in the orchestration scope. This was not the prescribed RED, a product finding or an app failure. No correction, test, syntax, API, copy or GUI action ran. Parent read the exact failed receipt, retained five-case test and closure evidence, and rehashed the test (`a8994f80…`) and immutable fence (`ba45708b…`). Current owner target `98121` and carrier `98119` closed with stopped/birth evidence and independent closure; the allowed collector returned normally. Failure artifacts remain intact.

One explicitly authorized same-protocol **P1c finish-only** recovery may create new `p1c/` files capped at 64 KiB, preserving all P0/P1/P1b bytes and the total 16 MiB/control 1 MiB caps. It has its own fresh 180-second-work/240-second-closure window and the same outside-owner target/ordinary carrier/collector rules. Reuse the retained exact test without rerunning setup: expected RED against P1 helper, minimal canonical-path correction, GREEN same five cases, original seven-case regression once, and new helper/driver syntax checks. No API re-resolution, broad scout, infrastructure retry/fallback, product/source/Gallery/Git, copy/fixture/CDP/app/GUI work is granted. An unexpected failure must stop again; no further retry is authorized under that grant.

P1c reused the exact retained five-case test and stopped at RED: 3 passed/2 failed, rather than the prescribed 4/1. The real selected-path alias assertion failed as expected. The extra failure was an authored expected-byte literal: terminal sourceURL removal already consumes the preceding LF, so the following removed map text has no ending LF. Payload/interior/sourceURL evidence, distinct-path, root/hash/status and invalid-UTF8 assertions passed. The normalizer matches the pinned loader; no normalization change is warranted. No correction/GREEN/original seven/syntax or app work ran. Parent read exact stdout/receipt `9b6b6d6f…` and independent closure; target `98576` and carrier `98574` were absent, with the permitted collector returning normally. Exact outer exec birth stays unproved.

A separately explicit **P1d offline finish-only** grant preserves every earlier byte. New `p1d/` files retain the same 64 KiB/16 MiB/control 1 MiB and fresh 180-second-work/240-second-closure limits/current-owner rules. Copy the five-case test with exactly one expected-map-literal trailing-LF removal; retain all assertions and record exact diff/hashes. Then isolate the alias RED (4/1), apply only the prescribed realpath fix in a new helper, run GREEN five plus original seven once and helper/driver syntax. No normalizer/loader/registration/payload/privacy/security-check alteration, setup duplication, API/app/CDP/copy/fixture/source/Gallery/Git/scout/delegation or protocol fallback is allowed. Any unexpected result stops; no further execution is granted without new review. Neither failed attempt is counted as a product bug or GUI failure.

### P1d Accepted Offline Handback

Parent reviewed the helper, exact single test delta, all seven final worker receipts/stdout, preservation and independent closure, then rehashed the bound files and diffed the helper against P1. Test `a8994f80…` became `34487a3e…` by deleting only two literal escape bytes `5c6e` from the final removed-map expectation; every other assertion/byte stayed intact. Helper `142d753b…` adds only `node:fs`/`realpathSync`, canonicalizes the selected existing path and changes its two comparisons. Root/hash/status checks, UTF-8/normalization/framing/privacy logic stayed unchanged. Driver `1cee33d0…` is byte-identical to P1 and now resolves the corrected relative helper. P1 entry/spec/compiler/loader identities stayed frozen.

Actual checks: expected alias RED 4/1, GREEN five 5/5 (38.2 ms), unchanged original seven 7/7 (37.0 ms), helper and driver syntax exit 0. The seven current-owner v2 targets (`98849`, `98855`, `98862`, `98868`, `98875`, `98883`, `98889`) each had matching root/group, recorded birth, stopped/empty receipt and an authenticated independent post-return snapshot. Final independent closure found all seven targets plus ordinary carrier `98845` absent; one ordinary metadata collector returned normally. Receipt hash is `75dac403bc7ab3a79402e2653ae14dca39284c423edd0a95a91ad5035f8fefde`. Added data was 41,836 bytes, final namespace 16,026,438 bytes, control 13,668 bytes, within caps. Final closure was 36,580 ms from the disclosed proxy; exact outer exec birth remains unproved and no host/GUI ownership is transferred.

Exact verification commands:

```sh
P1B_HELPER_FILE=/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1d/input-witness.mjs /opt/homebrew/Cellar/node@24/24.21.0/bin/node --test /tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1d/regression.test.mjs
P1_HELPER_FILE=/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1d/input-witness.mjs /opt/homebrew/Cellar/node@24/24.21.0/bin/node --test /tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1/regression.test.mjs
/opt/homebrew/Cellar/node@24/24.21.0/bin/node --check /tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1d/input-witness.mjs
/opt/homebrew/Cellar/node@24/24.21.0/bin/node --check /tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p1d/capture.mjs
```

All prior failed artifacts stayed unchanged; no setup/API/app/CDP/build/copy/fixture/Gallery/Git/delegation or PNG action occurred. Acceptance is narrow offline/recorded/non-hostile, never actual loaded-resource/UI/native-window/SDK-wide/installed/release/human proof. A **chat-only, no-tools/no-mutations** copy/fixture proposal was requested using existing facts; any bulk namespace/resource/clock/source-fence approval must be explicit and separate from this closed phase.

Actual loaded framing, route/content/mode, dark/no-skin state, save/restore, errors, exact screenshot geometry, current GUI-owner parent/birth and full closure remain future runtime gates. The later caller must await actual entry/launch evidence before starting the driver: guard readiness is reported before entry execution and is not app readiness. The former parent-only publication rule is superseded by the explicit custody transfer below.

## Direct Human Authorization and Custody Transfer

At 00:43–00:45 UTC on October 7, session `01a10f51` reported the exact new human exchange: after confirming only Command Palette and New Tab were complete, it proposed “retake the six unfinished comparisons, check the pictures, and update the gallery” in that session. The human replied **“Sure, do it.”** Feature sessions may remain closed; saved code/files are sufficient. Parent `01a109d9` explicitly released the serial Recovery → Search → Properties → Graph → Backlinks → Attachments queue and Gallery publication custody to `01a10f51`, with no concurrent Gallery/image/proof mutations or capture launches from the former owner.

This changes the coordinating session, not the proof or security standard. The new owner must make separate bounded source/resource/copy/fixture/GUI decisions and verify actual current loaded bytes, route/content/mode, built-in dark/no skin, exact CSS/device geometry, runtime errors, save/restore and full process-tree closure before allowlisted transactional publication. No prior failure, partial copy, closed clock, ordinary PID list or offline pass is adopted as fresh runtime proof. Existing unrelated Gallery entries and dirty changes remain protected; source/shared-helper/tests/B1/Git/push authority is not granted by this transfer. Raycast peer `01a0f5f3` was notified to preserve source/fence custody and remain on hold.

The former owner supplied exact official Recovery source/hash, P1 entry and P1d helper/driver/spec paths, actual initial-file/proof prerequisites, live public edit/save/restore/active-tab checks and the current Gallery baseline hash. It retains only its runner/preparation review reports and read-only review if requested. The new owner no longer needs former-parent routine copy/GUI approvals; its direct scope still requires fresh honest proof and cleanup. That initial custody record alone did not claim successful retakes or publication. The subsequent scoped completion is recorded below.

## Final Six-Set Publication and Parent Readback

The transferred owner completed Recovery7, Search4, Properties5, Graph3 (Global and Local), Backlinks3 and Attachments1: six comparison sets, seven PNGs. Each final capture records 1512 × 949 CSS pixels at 2× and a 3024 × 1898 PNG, built-in dark/no skin, actual current route/content/foreground versus background state, normalized executable-client registration and no capture errors/failed requests. All failed attempts and limited predecessors remain preserved. This is the selected private donor/runtime scope, not a broad fresh root build or raw-verbatim client/raw-loader startup-execution claim. No new confirmed product finding is inferred.

Publication created a new immutable image directory and two sanitized reports, changed exactly the six approved Gallery sections plus one dated notice, and preserved all Obsidian figures and 23 other sections. Existing dirty canonical screenshots, Palette/New Tab/New Note, content-alignment and old proofs were not replaced. The fresh prepublication snapshot is an across-publication boundary, not an invented full earlier handover baseline.

Parent independently rehashed the published Gallery (`e114f086…`), proof (`f1b2a778…`), report (`6a488904…`), all seven exact PNGs and their IHDR geometry; each has exactly one Gallery href and image src. At that readback, all 1,370 protected existing file/link hash/stat/identity tuples matched the fresh baseline. This parent report was updated afterward under retained ownership, outside the completed publication preservation window; the immutable publisher's receipts were not rewritten. Parent reran the exact focused command below: 8 passed, 0 failed, no app/browser launch or published-file write. Those assertions are offline capture-contract proof, not additional native/SDK acceptance.

```sh
node --test /Users/taowang/projects/tockteam/tests/tocktutor-capture.test.ts
```

The final owner publication receipt, independent actor-absence record and separate collector confirmation were reviewed. App/driver actors had already closed; the publication worker/controller, prior collectors and final collector were reported ESRCH within the fresh closure window. This supports recorded-actor cleanup only, not an exhaustive unknown-descendant/process-table, kernel containment or narrow-network claim. CSS-emulated screenshot geometry is not native-window geometry acceptance.

**Visual-review qualification:** parent image reads omitted both the canonical PNGs and smaller derived JPEG previews because of the inline-image limit; parent integrity/DOM/receipt verification is not parent pixel-level review. The producer confirmed actual visible pixel delivery for Attachments from its retained raw tool result. The other six PNGs retain earlier producer visual-review attestations and read-path entries, but their raw inline responses/payloads were not retained in its compacted context. That retention limit is neither proof of omission nor new raw-result recertification. Human visual acceptance remains pending.

At 02:25 UTC on October 7, `01a10f51` explicitly released capture-source-post-fence custody for this completed serial task only. This does not release Raycast B1, source implementation, the broader jshm task, native/installed/full-SDK/release/human acceptance or Git mutation. The B1 unsupported controller/resource/lifetime gate remains separately held. No Electron restart is needed for the Gallery-only update.

Published result:

```text
/Users/taowang/projects/tockteam/.agents/uiux/tocktutor/tocktutor.html
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-remaining-comparisons/proof.json
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-remaining-comparisons/report.md
```

Final private closure:

```text
/tmp/tocktutor-recovery-f51-20261007.noindex-bytecopy-016f55/runs/p4-publication-1/independent-closure.json
```

Private P0 evidence:

```text
/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p0-return.json
```

```text
/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p0-input-fence.json
```

```text
/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p0-carrier-receipt.json
```

```text
/tmp/tocktutor-recovery-f51-20261006.noindex-a34e81be/p0-independent-closure.json
```
