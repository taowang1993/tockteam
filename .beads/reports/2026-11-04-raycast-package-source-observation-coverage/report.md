# Source Observation Coverage

The saved root-set join completed once at clean source checkpoint `2fee5b648f4b0e1519594769c5ac29689071b25f`. It links **330 distinct source roots** to three earlier finite observations: 84 production roots, the separately captured YAML root, and 245 tool-only roots. The 85 production roots and 262 builder roots share exactly 17 root/manifest tuples. Every expected production and builder index appears once in the joined mapping.

This is a saved-metadata join. The observations occurred at different times. Source projection, provenance, actual dependency resolution, production closure, package execution, package ownership, atomic snapshot and full-goal acceptance remain false.

## Joined Scope

| Item | Count |
| --- | ---: |
| Production Roots | 85 |
| Builder Roots | 262 |
| Exact Shared Roots | 17 |
| Tool-Only Roots | 245 |
| Distinct Roots | 330 |
| Represented Entries | 12,088 |
| Represented Files | 10,790 |
| Represented Directories | 1,298 |
| Represented Internal Symlinks | 0 |
| Represented Logical File Bytes | 86,031,275 |

[Candidate index](launcher-package-source-observation-coverage-candidate-01.json) pins six bounded metadata shards, with row counts 64, 64, 64, 64, 64 and 10. Each row records the source path, declared name/version, production and builder indices, evidence group and root index, original root identity, and manifest size/hash/identity. The index retains the known unresolved `@electron/windows-sign` declaration from `electron-winstaller`; no platform exemption or successful resolution is inferred.

## Verification

[Root verification](launcher-package-source-observation-coverage-root-check-01.json) binds all 23 small input artifacts. It independently reconstructs the 17 overlaps and 245 complement, compares every shared root/manifest tuple, matches the production summary digest to its terminal binding, and compares all 45 YAML rows and 37 saved file-hash authority rows to the accepted reuse evidence. The current tool result’s 245 verified source indices match the frozen tool-only selector exactly.

The join reads only known small saved files, each within the unchanged **65,536-byte** retained-file cap. It opens neither large production/tool dataset, the original large graph, nor the original package trees. It does not query retired actors or replay captures, tests, builds, staging, native checks, or human actions. It does not revalidate all 12,088 payload records or rehash their original files.

The older production report, result and terminal-binding bytes match commit `3ab268fa`; the YAML dataset, result and terminal-binding bytes match commit `2f47dade`. Their [production report](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-production-payload-observation-3ab268fa/report.md), [YAML report](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-lock-yaml-payload-2f47dade/report.md), and the [tool observation and bounded archive report](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-tool-payload-observation-2fee5b64/report.md) remain separate finite evidence.

[Strong pre-execution review](launcher-package-source-observation-coverage-join-strong-review-01.json) verified the exact current source, all 23 inputs, the mapping and totals, and eight initially absent output names. Simplification, security/hardening and performance reviews found zero remaining material findings. The 84 production comparisons cover the nine common namespace fields through `maxFileBytes`. Earlier namespace-phase port-call estimates and payload-capture port counters describe different phases and are intentionally not equated.

The source passed syntax checks before its first execution. [Raw child result](launcher-package-source-observation-coverage-join-raw-01.json) was saved before status assertions and records exit 0 with empty stderr. [Runner evidence](launcher-package-source-observation-coverage-runner-evidence-01.json) preserves the invocation wrapper, syntax returns and the actual outer tool return as data. No new TDD cycle or product test result is claimed for this evidence-only transformation.

## Findings and Limits

Confirmed source finding: **one fixed, zero remaining**.

1. **[P3] An evidence label named an unestablished dataset field.** Source 01 named `dataset.rootSummaries[].sourceNodeIndex` even though this join does not open that large dataset. Source 02 removes that 41-byte suffix and names only the checked `result.control.verification.sourceRootIndexes` field. Root and strong review verified that this is the only change; source 01 remains unexecuted and preserved.

The independent result check also preserves a local verifier-pin transcription correction: its first check used a hash ending in `ce7`, while the supplied and observed candidate hash ends in `ce4`. It stopped before parsing the candidate. The candidate’s bytes and all identity fields matched; no artifact drift is claimed.

The source prefix and filesystem identities in these artifacts describe the original saved observations. Copied artifacts retain those historical facts as data; they do not authorize opening those original paths or adopting a replacement tree. All archived code is evidence and grants no replay authority.

## Continued Work

This checkpoint supports only the finite root-set join. Electron payload/link admission, external aliases and actual dependency resolution, original-stage joins, the staged dependency set, full-stage copy cost, the general package supervisor, static bundle inspection and a separately reviewed package-owner decision remain open. No package owner, dependency acquisition, builder import, signing, application, GUI, native or installed flow ran.

The full objective remains **37 groups, 131 clauses, exactly three exclusions and the approved extra launcher controls**, incomplete. The saved-menu pause of **735.324 ms** remains open. Task `tockteam-qwzg.10.5.12.11` remains in progress and preparation only.
