# Raycast Process Caller Migration and Descendant Verification

Source checkpoint: `8e5b935ed0e1869bcdc3956d267d733a9679422b`. This follows the initial ownership repair and evidence at `1c610855` and `04064d9a`; those historical artifacts remain unchanged.

The cleanup helper now keeps custody when a previously captured descendant still exists but its birth metadata becomes unavailable. Verification callers also register their actual child objects at spawn. A new private Node fixture verifies actual root close and authenticated descendant connection closure across all four cooperative/stubborn termination combinations.

This closes only the private descendant-verification task `.10.5.12.2.2`. The cleanup parent `.10.5.12.2` and verification migration `.10.5.12.2.1` remain open because older numeric-process assertions and signals still need migration. The full requirement remains **37 groups, 131 clauses, exactly three exclusions, plus the approved launcher controls**; the requirement audit and full goal are incomplete.

## Changes

| Commit | Change |
| --- | --- |
| `835816e4` | Fence unavailable descendant birth metadata, with a genuine failing regression and a known-different-birth control |
| `3deba225` | First four caller imports, mocked application-helper ownership, tracer workspace custody checks, and the actual Node root/descendant fixture |
| `d52aa76d` | First 20 SVG fixture import updates |
| `3afb46a8` | Remaining 24 SVG fixture import updates |
| `8e5b935e` | Remaining 11 non-SVG fixture import updates |

The last three commits change imports and their adjacent import comments/whitespace only. Independent full-file replay and AST checks cover all 55 files, including all C++ fixture strings and assertions. No native fixture body was executed. The initial four-file import acceptance is historical: some recorded hashes predate final parent adjustments, including the subsequent tracer custody repair in `3deba225`; current source hashes are listed separately in `checks.json`.

The application-helper fixture supplies fake spawn and process-metadata operations before running the real helper. Every numeric `process.kill` call throws, so its fabricated identifiers cannot reach the operating system. Delayed retirement waits for the fake child's actual close event even after `exitCode` changes. Abort and timeout signals are asserted on the retained child object.

The tracer no longer fabricates a `ChildProcess` from JSON metadata or deletes a workspace as a fallback. Its custody checker requires the recorded metadata and checks actual workspace absence using `lstat`; it never consumes the saved process number as authority. Six private filesystem cases cover missing/malformed records, surviving directories, dangling replacement symlinks and foreign paths. The real tracer command cases were not executed in this batch.

## Verification

| Gate | Result | Scope |
| --- | --- | --- |
| Unknown-birth regression | RED: 12 pass / 1 fail; GREEN: 13/13 | Isolated VM; operating-system effects mocked |
| Actual Node descendant matrix | 5/5 reported tests | One parent and four sequential root/leaf combinations; one run, 1001.292 ms total |
| Application helper and tracer custody | 13/13 | Seven fake-process helper cases and six private filesystem cases |
| First-party package/admission selection | 5/5 | Private packaging fixture, bounded FIFO reader and static artifact admission; no extension import |
| SVG import replay | 44/44 | Agent acceptance, root full-file replay and independent static review |
| Remaining import replay | 11/11 | Agent acceptance and root AST binding/every-non-import-byte replay |
| TypeScript | Exit 0 | Direct staged-Node `tsc --noEmit`; earlier failing receipts retained |

The descendant matrix launches only fixed first-party Node code. Each root creates one inherited-group leaf. A bounded, token-authenticated loopback protocol establishes readiness before cleanup; the test retains the actual root object and independently observes its close and the owned leaf socket's close. Both root and leaf have fixed fallback lifetimes, and passing cleanup must finish before those fallbacks. TERM/KILL expectations are checked for each combination. The four roots and four leaves completed; their retired identifiers were not queried afterward.

Before and after the actual run, the fixture, helper, typed facade and staged Node hashes matched. The fixture is 277 lines, SHA-256 `983301bc2764dbca45e7ee0c32879c13cad5d2eed5847c8a1c400fb233f0b375`; the run receipt is SHA-256 `1f62e12b895e972ce282e4aa47b9048163eba821fa95fb48ab8ff5e02a42cb7b`. Earlier fixture revisions and typecheck/setup failures are preserved as history, not counted as successful runs.

## Evidence and Remaining Scope

The sibling directory contains exact raw receipts, original import snapshots, acceptance/replay records, the final static inventory and review notes. `checks.json` records their sizes and SHA-256 hashes together with current source pins. Historical records retain their original checkpoint hashes; copying them does not make those older checkpoints current.

The prior v5 review notes overcounted two parameter-level clipboard-preparer calls whose actual children already came through the production wrapper. The v5 JSON itself identified **55 files and 71 call sites** in the import-only migration set. The current v7 scan covers 1,625 files, with 327 relevant file hashes independently rechecked: all 79 literal group-stop calls have shared/tracker evidence (76) or traced upstream ownership (three), and none retain the same-file raw-spawn registration gap. The independent static review used the simplification, security and hardening, and performance references; it found no blocker in the 55 import-only changes. Numeric signal counts remain candidates for separate review: local fake implementations must be distinguished from operating-system calls, and JavaScript inside string templates is outside the AST inventory's scope.

The new helper proves retirement of the retained root, observed descendants and original group under its documented identity checks. It does not establish process confinement or cover unobserved escape. Unknown identity remains an availability fence. Pathname checks do not provide atomic deletion against a same-user race.

No product build, package, application launch, native execution, installed update, real provider/account interaction or human acceptance occurred in this batch. The last CPU product build remains `1ebf7cb3`; it predates this cleanup source. The 735.324 ms saved-menu restoration pause and the GUI/native/installed/provider/full-goal gates remain open. No old interaction or retired-process probe was replayed.
