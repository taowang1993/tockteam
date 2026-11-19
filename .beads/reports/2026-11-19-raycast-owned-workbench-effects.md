# Owned-Desktop Workbench Selection and Paste

## Scope

This is a finite **PARTIAL, OWNED-DESKTOP, selected-Main** result for one owned-document selection read and five paste actions through unchanged selected Main provider bindings. The driver read the owned text field after each paste and checked its exact contents before accepting that step. The six action outcomes passed, but this is not a full Desktop or installed-app result and it does not complete the broader compatibility goal.

The fixed command is `owned-workbench-effects-proof/show`, mode `view`, digest `dc78b021155f9ef97ff22802f73d952efae341ffb0e6b64ab94911219462ffa6`. The actual owned receiver contained `Before [Owned Selected Text 李] After`. Six separate SDK sessions produced six successful outcomes: one Main DOM selection match and five native paste-provider successes. Each session recorded its corresponding success status; all five paste actions hid the launcher after dispatch.

## Results

| Case | Result |
| --- | --- |
| Selected text | The owned receiver returned the exact selected phrase `Owned Selected Text 李`; status `Selected Text Matched` |
| Current `Action.Paste` | `Owned Current Paste 李`; status `Current Paste Succeeded`; provider succeeded |
| Legacy `PasteAction` | `Owned Legacy Paste 李`; status `Legacy Paste Succeeded`; provider succeeded |
| Direct `Clipboard.paste` | `Owned Direct Paste 李`; status `Direct Paste Succeeded`; provider succeeded |
| Number `Clipboard.paste(42)` | Number paste completed; status `Number Paste Succeeded`; provider succeeded |
| `pasteText` alias | `TockLauncher Paste Check Complete`; status `Paste Text Succeeded`; provider succeeded |

The fixed selection and each paste occurred in its own SDK session. The final known text was the last paste write. The run did not read the clipboard after that write, and it did not save or restore original clipboard contents.

The private run recorded two dark, no-skin launcher captures: `owned-workbench-selection-dark.png` (201,473 bytes, SHA-256 `22923f4015c4c884fab4a227c4ed6ee05e400a09a93cad11d1fe6aa2ec48f5fc`) and `owned-workbench-paste-dark.png` (249,045 bytes, SHA-256 `40349f0b7d9457c84e7fdb6b68c003451ee670ca8f25cbe377d42be3b377d2bb`). Capture checks passed; the geometry was emulated. The selection capture shows `Selected Text Matched`. The final paste capture is scrolled to the general settings controls and installed digest; the paste completion and receiver are below the viewport. Both captures retain the stale heading `Command Inputs — No Native Effects · Built-In Dark`, which is a fixture-label defect and does not indicate that native effects were absent. The captures do not provide independent clipboard observation or pixel-level proof of insertion.

## Authorization and Cleanup

The user approved the unchanged selection-and-paste check through reply call `0794f45c97be43cea7595d788c8f5338`; the unlock confirmation was reply call `a292be0b15964ac485143ab6084e4272`. The accepted terminal run was handle `19478`, exit 0, final chunk `edf183`, consumed. The raw assertion's `approvalReceiptVerified` field is false; the genuine answer and unlock receipts are separately pinned below. No clipboard backup or restore occurred.

The run used the repository's Electron 42.3 Main window on the authorized main display (display ID 1); it was not a packaged installation. The raw receipt reports normal exit code 0 with null signal, full cleanup, 18 observed actors, six observed command groups with six explicit retirements, no SecurityAgent, and no changed protected files. The manager closed successfully and reported no unrelated calls or errors.

Source revision was `6af3f542a546eadbcadd0c1b163102c970ee876e`. The six outcomes and two captures are pinned in the raw result, inner proof, manager proof, and terminal acceptance summary. Only the two qualified captures accompany this publication; raw runtime receipts, including all three failures, are preserved byte-for-byte in the linked gzip archives.

## Prior Attempts and Limits

Earlier attempts remain failed and are not promoted: handle `61997` timed out during CDP startup before capture or paste actions; `37336` reached six positive actions but failed the final capture geometry check (1512 × 917 instead of 1512 × 949); `93472` was locked and performed no actions, failing receiver focus. Their receipts remain preserved in `/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/workbench-effect-launch.noindex-egvGt7/`. No case from those attempts is counted here, and the accepted handle `19478` was not rerun.

This result does not prove external AX/PSN observation, Finder behavior, global-key behavior, native permission-denial handling, independent clipboard contents, pixel-level paste verification, physical geometry, human acceptance, full Desktop or installed behavior, or whole-goal completion. It covers only the owned document, selected Main route, six fixed actions, and this successful run. No behavior from a failed attempt is counted toward these six results.

See [2026-11-19-raycast-owned-workbench-effects/proof.json](2026-11-19-raycast-owned-workbench-effects/proof.json) for exact session outcomes, capture and receipt pins, authorization, cleanup, and acceptance limits.
