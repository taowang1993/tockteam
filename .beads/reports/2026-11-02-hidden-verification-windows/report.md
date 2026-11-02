# Hidden Verification Windows

An explicit, authenticated development mode now suppresses owned-window presentation and reports native window state through the existing private proof channel. This completes the source-only prerequisite `tockteam-1i1h.1`. The parent hidden-window/fullscreen issue and the full Raycast goal remain open.

The code is at `3638c867`, following admission `60a1c985`, controller `5a35b0db`, and protocol `1e91cd8a`. These four commits change five implementation files and eight test files. No application, build, package, installed app, or user profile was launched or updated for this task.

## Behavior

- `TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF=1` requires a development build, inactive mode, denied effects, connected parent IPC, and a valid 64-character lowercase hexadecimal nonce. Other explicit values, packaged requests, and installed first-use combinations reject.
- The controller skips presentation, app focus, and foreground-app capture. It rejects visible, focused, destroyed, or replaced owners and retains renderer setup, bounds, and cleanup.
- Main suppresses ready-to-show, maximize, restore, focus, pop-out presentation, and Dock presentation. Hidden print/pop-out windows disable native focus, fullscreen, and maximize. Browser opening and the launcher's global shortcut registration refuse in this mode.
- Hidden READY advertises the mode. Checkpoints contain copied, frozen native visibility, fullscreen, maximize, and bounds data; the client requires matching window identities and complete native rows. Facts are bounded to 32 current windows and signed 32-bit geometry. Listeners cover at most 32 windows across a session, and the violation count saturates at 64.
- Show, maximize, and fullscreen-entry events remain failures even if the next sample looks hidden. Shutdown samples again and preserves the existing authenticated drain/close contract. Ordinary, inactive, and installed modes retain their previous behavior.

Electron documents that `showInactive()` displays a window without focusing it, and that `maximize()` can show a previously hidden window. Its native `isVisible()` reports window visibility. These distinctions motivated suppressing presentation before it occurs and checking native facts. [Electron BrowserWindow documentation](https://www.electronjs.org/docs/latest/api/browser-window)

## Verification

The final gate passed **188/188 tests across 12 explicit CPU selectors**, with no skips, cancellations, or todos. TypeScript `--noEmit` passed. Root reviewed code simplification, security/hardening, and performance; current findings are zero. The proof-channel suite includes a real provider/client composition over an in-memory fake channel. Main tests execute only selected declarations and callbacks with fake dependencies, never the complete Main module or real Electron.

| Slice | Accepted Failing Evidence | Passing Evidence |
| --- | --- | --- |
| Admission | 1/9, then 0/4 strict-input cases | Same test bytes: 9/9, then 13/13; compatibility 27/27 |
| Controller | 0/8; then 8/9 after adding owner-destruction case | 50/50, then 51/51 with existing cases |
| Provider | 1/25 | Same initial test: 34/34 with legacy focus cases |
| Client | 3/22, then 19/22 after handshake support | Protocol 73/73 |
| Review Boundaries | 47/49 listener/sticky-fault cases; sparse-list case 23/24 | 75/75, then composed 78/78, then 79/79 |
| Main | 8/20 | Same initial test: combined 181/181; seven later auxiliary cases produce final 188/188 |

The initial admission draft overconstrained one installed-mode error message; it was corrected before implementation, and both versions/failures are preserved. Early client native cases stopped at missing hidden READY support; their native assertions were unreached. After implementing only the handshake, three checkpoint failures remained. One intermediate typecheck failed on three type narrowings; those were fixed, with two non-null assertions added to the provider test. Later test hashes are recorded separately.

Review found and fixed three new private-proof issues, each with a failing witness: excess focus listeners, a client forgetting a faulted provider checkpoint, and a sparse native array bypassing completeness checks. No current finding remains. The first controller cases caught presentation counters after a toggle hid the fake window; they do not establish that a final visibility sample alone catches a transient show.

The existing client unit file performs a read-only census of its current test owner. No saved or fake PID was queried. The task ran the explicit CPU selectors, typecheck, Git, and metadata publication. It did not launch Electron or execute a GUI/native proof.

## Remaining Verification

Actual macOS window visibility, fullscreen transitions, screenshots, and the historical fullscreen cause remain unverified. Handoff line 205 requires the supplied extended-display tool, its owned CDP connection, and complete cleanup; that tool was absent at the final check. This source change grants no fallback launch authority.

The existing standalone settings proof still selects the older inactive mode. It was not executed and is not an eligible producer under the current handoff gate. Integration with a compliant display producer, packaged/installed acceptance, and the remaining Raycast fidelity, provider, performance, and human gates remain open. The ledger was not changed; full-goal completion remains false.

## Evidence

- [Final Tests, Typecheck, and Main Review](hidden-main-final-quality-review-03.json)
- [Admission Review](hidden-proof-admission-quality-review-01.json)
- [Controller Review](hidden-proof-presentation-quality-review-03.json)
- [Protocol Review and Resolved Findings](hidden-native-protocol-quality-review-06.json)
- [Commit, Runtime, and Custody Verification](verification.json)
- [Complete Evidence Manifest](manifest.json) and [Checksums](SHA256SUMS)

Drafts, accepted test snapshots, original failures, intermediate source versions, and native tool-return records are preserved as data. Agent inventory nanosecond values are not authoritative; Root's string-valued seven-field identities are recorded in the accepted pre-RED receipts and manifest. The captured publication program is metadata-only provenance and must not be replayed into an existing destination.
