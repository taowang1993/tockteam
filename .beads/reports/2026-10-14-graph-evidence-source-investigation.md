# Graph Evidence Source Investigation

## Status and Scope

The user approved the previously proposed **source-only investigation**, not a new native safety run, Electron/Desktop/browser launch, screenshot capture or reuse of the consumed `b1286f38` run. Source investigation and report-preservation checks passed; bounded independent report review found **0 remaining actionable discrepancies**. Source-only task `tockteam-nq5v.24.1` is complete. Parent task `tockteam-nq5v.24`, Graph acceptance and four screenshots remain open.

**No extended-display resizing is needed for the gallery's CSS-emulated screenshot method.** Parent's earlier physical-fit blocker was incorrect. The malformed saved inspection evidence remains unresolved; it cannot be repaired or converted into a complete native receipt by adding a brace.

Only installed source text, gallery guidelines/proof, the explicitly supplied saved final-result artifact and Parent-owned reports were read. No SDK/provider was imported or constructed; no actual session/transcript/native-log/capability body was read; no native, status, controller, socket or PID operation was made. No app/browser/CDP connection, capture, build, install, shared-setting change, staging, commit or push occurred. Historical roots, helpers, clocks, screenshots/Gallery and PIDs `48389`/`8712` remain protected. The temporary audit writes only its own private proof.

## Confirmed Findings

Total confirmed findings in this investigation: **2 evidence/assessment findings; 0 confirmed runtime/product bugs**. The exact historical cause and remaining runtime checks are listed separately, not counted as bugs.

1. **P2 — The saved inspection representation is malformed and is not a mechanically preserved original tool receipt.** Impact: the saved Step-2 block is invalid JSON, so its displayed cleanup fields cannot establish complete inspection/cleanup proof. Affected path: `/Users/taowang/.pi/agent/sessions/--Users-taowang-projects-tockteam--/subagent-artifacts/b1286f38-02c0-4155-b502-8ffac0ae8eb9_delegate_output.md`; the earlier Parent report/copy claims are affected too. Deterministic evidence: Step 1 parses; Step 2 ends `RlfcmP"}` with only the cleanup object's closing brace, and JSON parsing fails at position 1017. The closing Markdown fence and final prose follow the defect, so this is not simply the last character at file EOF being lost. Current source saves assistant-final text, not an independently captured tool envelope. Fix/verification status: **unresolved historical receipt completeness**. The raw source remains byte-for-byte/full-nine-field unchanged. Parent's brief two-brace normalization/equality claim remains withdrawn; the literal malformed text is preserved. A fresh future run needs mechanically captured tool-result evidence, not another model transcription. No historical repair or runtime retry was performed.
2. **P2 — Parent incorrectly treated screenshot viewport width as required native-display/window width.** Impact: the current reports wrongly asked the user to resize an already-connected display and introduced a false screenshot blocker. Affected paths: `/Users/taowang/projects/tockteam/.beads/reports/2026-10-14-graph-session-binding-safety-check.md` and `/Users/taowang/projects/tockteam/.beads/reports/2026-10-14-graph-delegate-definition-resolution.md`, plus Parent's status replies. The gallery explicitly distinguishes CSS-emulated geometry from native-window acceptance. Its linked proof records a `1366 × 994` native window with `cssViewportEmulated: true`, `[1512, 949, 2]` renderer geometry and `[3024, 1898]` output. The existing Graph query proof implements the same emulation. Fix/verification status: **corrected in the current reports and chat**, with original evidence blocks/measurements preserved. No screen setting, screenshot target, native-window constraint, saved helper or native receipt was changed. This correction grants no new launch and does not establish native-window acceptance.

## Deterministic Source/Text Checks

An assert-only Node check used owned regular-file held descriptors and compared all nine metadata fields before/after each read. The original allowed final artifact also matched its full-nine-field tuple and SHA after the check.

- Saved final artifact SHA-256: `67b32087e5d3e5c39ac153b08d6e7d5aa4f28b9b841f178eaf263ecb7b2ec6f6`.
- Both Step-1 JSON lines parse. Step-2 JSON does not parse: `Expected ',' or '}' after property value in JSON at position 1017 (line 1 column 1018)`.
- The malformed block contains no tool/preview-truncation marker and is followed by the closing fence and final prose.
- Current provider source uses `JSON.stringify({ ...state, cleanup })` and separately returns `details: { ...state, cleanup }`.
- Current final-output selection/persistence reads assistant text; the artifact writer writes that string without an inline-preview cap.
- The current notification cap does not write the saved artifact.
- Gallery metadata and the existing Graph query helper both specify CSS emulation at `1512 × 949 @ 2`, producing `3024 × 1898` screenshots while native window bounds can remain `1366 × 994`.

Private audit script:

```text
/tmp/graph-evidence-source-audit.noindex-OOeeAZ/source-check.mjs
```

Private complete source proof, including current SHA values and nine-field source tuples:

```text
/tmp/graph-evidence-source-audit.noindex-OOeeAZ/source-proof.json
```

Exact verification command (already executed for text diagnosis; **not a native readiness receipt or authorization to repeat the old run**):

```bash
set -e
checker=/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-openssl-startup.noindex-Ar5P6m/prelaunch-config-check.pl
pin=$(/usr/bin/shasum -a 256 "$checker")
test "${pin%% *}" = 0ff4ebed50e338196727e51e0349a793a2aa2a2d6de9da722617cec2c7f4d4fc
unset PERL5OPT PERL5LIB PERLLIB PERL_LOCAL_LIB_ROOT PERL_MB_OPT PERL_MM_OPT DYLD_INSERT_LIBRARIES DYLD_LIBRARY_PATH DYLD_FRAMEWORK_PATH DYLD_FALLBACK_LIBRARY_PATH DYLD_FALLBACK_FRAMEWORK_PATH DYLD_ROOT_PATH DYLD_IMAGE_SUFFIX DYLD_FORCE_FLAT_NAMESPACE DYLD_VERSIONED_LIBRARY_PATH DYLD_VERSIONED_FRAMEWORK_PATH NODE_OPTIONS NODE_PATH NODE_CHANNEL_FD NODE_CHANNEL_SERIALIZATION_MODE
export NODE_DISABLE_COMPILE_CACHE=1
/usr/bin/perl -T "$checker"
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node /tmp/graph-evidence-source-audit.noindex-OOeeAZ/source-check.mjs
```

The existing inert checker/configuration SHA matched; HOME was preserved and compile cache disabled. The Node script imports only standard-library assert/fs/crypto and executes no SDK, provider or capture helper. Its GREEN result means the source/text assertions hold, **including the expected invalid inspection JSON**; it does not turn Step 2 into a PASS.

## Source Boundaries

### Public Inspection Result

Current provider:

```text
/Users/taowang/.agents/extensions/extended-display/index.ts
```

Lines 75–77 call owned cleanup before the inspect return, then serialize the complete plain outer object with `JSON.stringify` and supply the same structured `details`. Under those current source semantics, successful serialization produces valid JSON; this code has no manual outer-brace string construction or preview slicing at that boundary. It is a source observation, not proof of the exact code/result consumed by the old owner or of historical closure. The index's current SHA is `4ecbf323f1cf0ba3d0456ec30e88e80e92cdaac3d32c2e0dba3bd978ca365375`.

### Final Answer Versus Tool Result

Current `pi-subagents` source:

```text
/Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/shared/utils.js
/Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/runs/background/run-child-session.js
/Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/runs/background/subagent-runner.js
/Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/shared/artifacts.js
```

- `utils.js:234–273`, `getFinalOutput`, selects text from messages whose role is `assistant`; it is not a raw-tool-receipt selector.
- `run-child-session.js:478–485` obtains that final assistant text.
- `subagent-runner.js:1087–1103` derives the output from `finalResult.finalOutput`, with optional acceptance stripping/configured output handling. `:1198–1208` passes the final output to artifact persistence; `:88–92` writes it to the output artifact.
- `artifacts.js:197–200` writes the supplied string as UTF-8. The nonempty-output formatter returns its input unchanged.
- `acceptance.js:896–919` strips only terminal acceptance-report forms, not these `text` fences.

Therefore a saved `_output.md` is a durable final answer, **not automatically original tool bytes**. Labeling copied JSON in that answer “complete original” does not change its provenance. Raw tool result messages are a separate data type. The diagnosis did not read any real session, transcript or diagnostic-event log to recover those messages.

### Inline Notification Preview

Current source:

```text
/Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/runs/shared/single-output.js
/Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/runs/background/notify.js
```

`single-output.js:182–207` caps inline output at approximately 2000 characters and points at the full saved file; this function reads but does not write the file. `notify.js:1–16` imports that cap and has separate bounded-preview handling. This explains the visibly truncated completion notification, but **preview truncation alone does not explain the malformed full saved artifact**. No notification or old actor was queried again.

### Screenshot Geometry

Owning guideline, historical geometry metadata and current Graph implementation:

```text
/Users/taowang/projects/tockteam/.agents/uiux/tocktutor/tocktutor.html
/Users/taowang/projects/tockteam/.agents/uiux/tocktutor/content-alignment.json
/Users/taowang/projects/tockteam/scripts/tocktutor-graph-queries-proof.mjs
```

The full HTML says “Geometry is CSS-emulated, not native-window acceptance.” `content-alignment.json`'s `noteNavigationRefresh.placement` records the `1366 × 994` native window and explicit emulation. `tocktutor-graph-queries-proof.mjs:159,180–181` labels this limitation and sets `Emulation.setDeviceMetricsOverride` to the canonical virtual viewport. Screenshot acceptance still requires verified actual renderer geometry, 2× output, route/content/mode, built-in dark theme/no active skin, runtime-error checks and approved transactional publication. Physical window placement must still obey the extended-display guard; CSS emulation is not permission for native-window overflow, main-screen use or a native-parity claim.

## Ranked Hypotheses and Limits

1. **Final-answer transcription/preservation boundary:** most consistent with current source. The child final answer is not a mechanically stored tool envelope; a copying defect can exist inside otherwise complete final prose. The exact historical location where the brace disappeared remains unproven without the original tool response.
2. **Notification preview truncation:** confirmed for the visible completion notice, but insufficient by itself: the full saved artifact also contains the defect, and the preview cap does not write it.
3. **Artifact-writer truncation:** no such truncation is present at the reviewed current string-write boundary. A historical mapped-code difference, other transformation, outside write or storage failure is not disproved from this source-only read.
4. **Malformed original provider result:** the reviewed current inspect code serializes the complete object rather than manually joining braces. The old owner's exact original result/loaded index is not independently available in the permitted evidence, so this is not promoted to a proven impossible historical cause or a runtime finding.

The documentation path in the harness instructions for Pi 1.0.4 was absent; normal filesystem discovery found installed Pi 1.2.0 docs, which were read as text only. No package was updated/installed and no host was imported. These docs/current source cannot rebaseline or attest the historical owner image.

## Smallest Safe Prevention for a Future Run

This is a proposal, **not installed code, a prepared new owner or a cold grant**:

1. Preserve future results mechanically through a reviewed, normally loaded child-only evidence hook, not a model's final-answer copy. Pi's documented `tool_execution_end` event carries the call id/name, complete result and error flag; `tool_result` carries text content and structured details. The current SDK source forwards these event fields normally.
2. Capture only the explicitly approved readiness/INSPECT calls into new private, exclusive-write receipts. Bind them to the actual SessionManager metadata and admitted owner; retain exact text content, structured result, error/completeness flags and file/hash identity. Do not reconstruct/append braces, redact by replacing fields silently, infer an SDK UUID from a directory, read transcript bytes or register extra tools. Event data is SDK tool-boundary evidence, not original OS bytes or mapped-image attestation.
3. Test before any cold grant: unchanged valid text/details, malformed/error/missing result rejection, private/exclusive receipt destinations, sticky recording failure and session replacement/truncation checks. A recording failure must be independently visible and block later actor work; handler exceptions alone must not be assumed to stop the run.
4. Admit the complete normal future definition/source/profile and separately authorize one genuinely new bounded safety check. Preserve all old roots/receipts/clocks. Only after the remaining safety/admission/cleanup gates are accepted may the user separately approve the Graph app/capture stage using the existing emulated-geometry helper.

No raw SDK/socket workaround, old-owner status/stop, rerecorded historical artifact, replay of the consumed lease or weaker output/profile fallback is proposed.

## Still Unknown or Unverified

The old original INSPECT envelope, exact historical missing-brace cause, requested progress-update delivery, actual owner mapped-image/kernel ownership, atomic configuration consumption, full non-main/non-mirror topology and native-host/broker/descendant closure remain unverified. Reported cleanup fields alone are not complete accepted proof. Prior Graph contrast/final-query concerns, fresh Graph/Desktop acceptance, four screenshots and user visual acceptance remain open.

Source-only investigation and truthful report preservation can complete despite those documented limits; **the Graph task cannot**. No app restart/opening is requested by this report.

## Final Review and Preservation

Reviewer `01a11737` read only this report, the two named current Graph reports and the private source-proof JSON. Result: **0 remaining actionable discrepancies**. The reviewer confirms the scoped two findings and also withdraws its earlier physical-width blocker. It did not independently read underlying source/artifact files, hash/stat them, import anything or perform a runtime/native operation; current source tuples and file-preservation checks remain Parent's evidence, not independent runtime attestation.

Parent's final assert-only report check passed: the entire literal saved final block still equals the original saved artifact, its nine-field tuple/SHA are unchanged, the false active width blocker is removed, findings/proposal/safety limits are explicit, and all three current reports have no whitespace diagnostics. Only these Parent-owned reports and Beads were updated in the checkout; the original malformed evidence remains untouched. Git index is empty; unrelated dirty files remain external. No source behavior was modified and no app, browser or server was started for this investigation.
