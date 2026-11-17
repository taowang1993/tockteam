# Native File Dialog Interruption Proof

This report records two finite native FilePicker interruption observations using the first-party `check-files` fixture and `Files Only` flags.

## Results

- **Owner close:** The owner-close subcase passed within aggregate run 35497. A native sheet was observed attached to window 2, then detached and hidden after the owner window was destroyed. The original command child retired, the observer released, and the app exited normally with code 0. The parent remained listed in the app’s windows inventory; no window-removal or compositor-completion claim is made.
- **Command replacement:** A separate run, 41792, passed. The native sheet detached while the same owner process/window remained alive, visible, and key. Original child 73684 retired and replacement child 73726 was observed. The observer released and the app exited normally with code 0.

The original aggregate run 35497 **did not pass as a whole**: its replacement request omitted the required installation identifier and was rejected by the selection guard. The aggregate stopped before normal completion of that subcase. Its owner-close subcase is recorded above as a passing finite subcase, not as an aggregate pass. The separate replacement run provides the passing replacement evidence.

Both runs observed a file-only dialog (`canChooseFiles=true`, directories, hidden files, and multiple selection disabled). The runner selected no files and observed no native cancel event. The two observations are sequential finite proofs, not a claim of complete FilePicker acceptance.

## Cleanup and Inputs

Both terminal summaries report cleanup passed: no remaining owned processes, unowned group or marker matches, protected-file changes, SecurityAgent appearance, or app left installed. Temporary application copies and backups were removed, and the source package was preserved. The replacement run preserved the original input inventory and reported zero selected sample ctime changes. The owner-close aggregate likewise reported zero selected sample ctime changes and preserved its profile.

The replacement result’s application output contains the expected closed-extension callback error and a generic `desktop:tocktutor-dispatch-next` sender-unavailable warning. The cause of that warning is unattributed; this report does not claim a universally clean application log. The owner-close aggregate had no captured errors or failed requests, but that does not turn the failed replacement subcase into a passing aggregate.

## Scope Limits

No files were selected, and no submit, native cancel event, default/control focus, physical input, accessibility permission, VoiceOver, or human acceptance was tested. No other flag combination, value/reference/blur/typed-submit path, or full FilePicker acceptance was established. The owner-close observation does not establish native parent-window removal or compositor completion. These proofs cover only clauses 32 and 34; clauses 31 and 33 were not tested.

The signed package was an existing artifact and was not wholly built from the current source (`wholeAppBuiltFromCurrentSource=false`). The native observer binary was reused; no SDK or package compiler/repack run was part of these proofs. The overall 37-group, 131-clause goal remains incomplete, with its 3 exclusions and 6 controls unchanged; 13 broad families remain unfinished.

The previously accepted finite timeout proof remains separate and is not replayed or relabeled here: [2026-11-16 native FilePicker timeout report](2026-11-16-raycast-native-file-dialog-timeout.md).

The verifier-only installation-identity correction passed 37 focused checks and TypeScript checking before the replacement run. Source checks and native observations are recorded separately.

## Evidence

The JSON companion pins the terminal summaries and raw result files by path, byte count, and SHA-256, along with the source proof heads and the existing package/timeout references.
