# Bounded Tool-Payload Observation: Failed Attempt

The first actual 245-root tool-payload observation failed. The reader reached stage-zero row verification, where a path-domain assertion rejected the original manifest path. No dataset, result, root admission or accepted payload observation was produced. The exact packet is spent and will not be replayed.

| Result | Evidence |
| --- | --- |
| External tool | Terminal status 1; both original returns saved before assertions |
| Supervisor / Caller / Reader | Observed terminal status 1; all handles retired |
| Watchdog | Closed and complete; no kill attempts or supervisor errors |
| Present outputs | Six logs and observations, including two empty failed stdout files |
| Absent outputs | Payload dataset, result and root admission |
| Saved input/source pins | All 59 current small pins unchanged; known namespace metadata streamed and unchanged |
| Repository | Clean at `62bca087b57b416bc233716af12f5dc2a8544c71` before and after the attempt |

The reader's pure verifier recognized the captured label `electron-builder/package.json`, then compared it directly with the plan's absolute original manifest path. The namespace planner deliberately retains an absolute `sourcePackageRoot` and `manifest.path`; capture rows use a root-relative label. The original synthetic fixture used a relative label for both fields, so its earlier passing checks missed this production shape. Root and the independent reviewer confirmed the mismatch by reading the pinned source and saved stderr. No target paths or retired process IDs were queried during diagnosis.

The terminal error is preserved in [the original worker stderr](launcher-package-tool-payload-worker-stderr-01.txt). It identifies `verifyToolPayloadRows` at line 58. Source order shows that capture returned before this assertion, but successful hash counts were not recorded. The independent caller capture had not begun. This failed integration is not a genuine TDD red test and does not establish a completed or stable payload inventory. The supervisor observation's static `contentHashed: true` field is not successful-observation evidence; [the failed terminal binding](launcher-package-tool-payload-failed-terminal-binding-01.json) supplies the authoritative classification.

The attempt followed a fresh exact launch review. Before invocation, Root verified the current source/evidence pins, the Node body digest with 64 KiB streaming, system shell identity, clean head and all nine output absences. The corrected packet used noninteractive, nonlogin `/bin/sh`. The shell facts and primary documentation are retained; Bash's noninteractive sh startup behavior is documented in the [GNU Bash manual](https://www.gnu.org/software/bash/manual/html_node/Bash-Startup-Files). The earlier unrun zsh packet remains blocked and is archived for history. The system shell executable is trusted platform infrastructure; user startup files were not inspected or admitted.

Strong launch review 01 is preserved. Review 02 corrects two documentation statements: the final review did read preflight and known metadata as data, and the authenticated custody bootstrap precedes complete graph authentication. Root checked that the change was documentary only. Neither report alone authorized invocation. Root's separate one-command GO was consumed by this failed attempt.

The observed actors were supervisor 63584, caller 63601 and reader 63612. Tool session 53028 is terminal and retired. These values are historical correlation data and must never be queried or signaled. The watchdog recorded 3527.454625 ms for this failed observation, which is not a successful payload measurement or an assessment of the unresolved 735.324 ms menu pause.

The 28 earlier private checks and corrected launch's three syntax-only checks were not rerun to publish this report. They remain valid within their synthetic and syntax scopes; they did not prove the production path join. Every spent reader, caller, verifier, preflight, launch packet and output remains unchanged. The two empty stdout files are preserved only as exact failed artifacts, with no generic empty-file admission.

Next is an inert regression using absolute original manifest paths and relative captured labels, followed by a new verifier generation that preserves manifest identity, size and SHA checks. Any future actual observation requires new entry and packet generations, distinct output names, and fresh Root and strong review. Packaging, dependency resolution, provenance, source projection, production closure, package ownership, native/GUI/installed checks and the full 37-group / 131-clause goal remain unaccepted.
