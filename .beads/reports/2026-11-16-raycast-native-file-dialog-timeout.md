# Owned FilePicker Native Timeout — Finite Acceptance

This records the accepted native timeout execution: session 5685, terminal exit 0, chunk `89e8db`, source proof head `0f8fc4aa5a4b070f79bc610184aaf11a06073982`. **Confirmed product findings: 0.** The earlier selector mismatch was fixed and is documented separately; this report covers only the subsequent finite native timeout proof.

## Observed Run

One owned empty FilePicker dialog was opened with file selection enabled and directory selection, hidden files, and multiple selection disabled. The original owner window was visible, focused, and focusable before and after activation. The baseline native readback had the parent key; while the sheet was pending, the same panel was visible, attached, parented, listed by the parent, key, and identified as its sheet, with parent sheet count one. The owner window was visible but not key during the sheet. After the timeout, the same panel was inactive and detached, all parent/sheet relationships were gone, sheet count returned to zero, and the parent was key again.

The owner identity tuple remained the same across arm, reads, and release; observer lease/observation ID remained `1`. The exact timeout message appeared and the original command child retired. The pending panel was first observed at `2026-11-16T05:05:10.427Z`; detachment was observed at `2026-11-16T05:06:10.549Z`, 60,122 ms later. The read-only observer was released, then the app requested its own normal quit and exited with code 0 and no signal.

Cleanup recorded 51 observed actors and no remaining owned roots, unmatched groups or markers, or changed protected files. The temporary application was removed; the source bundle, ASAR, native module, and selected sample ctimes were unchanged; no SecurityAgent appeared. The report does not establish extended-attribute stability or the origin of unrelated metadata changes.

The runner made no file choices or form submissions. No native cancel event was independently observed. `runnerSelectedFiles`, `completeFilePickerAcceptance`, and `fullGoalComplete` are false. The run proves this bounded real native timeout and teardown only.

## Scope and Limits

This is partial installed evidence for **clauses 32 and 34 only**. Clauses 31 (FilePicker values/defaults) and 33 (references/callbacks/submission) were not tested. It does not establish owner-window close behavior, replacement behavior, default/control focus, physical input, VoiceOver, human acceptance, other flag combinations, or a native focus/window-hide event. The panel/parent key readbacks establish the reported AppKit state transitions, not physical keyboard delivery or a compositor completion signal.

The existing gold package is `b2ScJu`, with `wholeAppBuiltFromCurrentSource: false`: package source `b44a69e95adbfb2b5af17f22443b705f0b0f903e`, inherited Main `8725b694cd7d222e8b214de6d06711b57e0f569a`, native module `a604b6ab000bc4bc0d8ad303dac5d6a47b7c959a`, and refreshed frontend `81ae4068533e5a7349992082aec58ed5798c9bb2`. The proof head is recorded separately above. The 13 focused source checks are separate from this native execution and were not rerun for this report.

This report makes no status, exclusion, total, or full-acceptance changes. The full feature/goal remains incomplete.

## Evidence

- Acceptance summary: `/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/native-timeout-acceptance-summary.json` — 10,302 bytes, SHA-256 `e74537f60bf76d622b6fdf25a4d8857c7b8a30519e8395b7ad45504f7934b9d5`.
- Pinned original installed-run result: `/Users/taowang/projects/tockteam/.cache/raycast-installed-proof.noindex-HFl2pt/transition.noindex/result.json` — 59,595 bytes, SHA-256 `a68f0a4aeece42009d1ce4657367dfa26c76d890e2f51814da785bfd9bdd2a5b`.
- Selector continuation and approval continuity: `/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/selector-runtime-continuation.json` — 1,868 bytes, SHA-256 `92bcec858ea7ff7dd30accff68bd2db5d479ab98b6e7b713c241ec75b58a0ff4`.
- Package metadata: `/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-b2ScJu/result.json` — 16,936 bytes, SHA-256 `1c56fb9116e2d1a25c6709b08af2b5b47ce0b697deb6627e7cc08ea8d30508a2`.
- Read-only native observer artifact recorded by the continuation: `/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/observer-build.noindex-4IdFl0/native-menu-observer.node` — 96,680 bytes, SHA-256 `d517d378577e94f5bb0438eaab9b5d8a4ca9dfe49d946ca141b9d9b04d7c32fe`.
