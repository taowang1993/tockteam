# Declared Alias Coverage and Production Copy Planning

The saved builder declaration graph now maps to the previously joined 330-root observation index. All 401 present aliases point to roots represented by that index. One optional alias remains absent. This is a saved-metadata result; actual dependency resolution, private copying, packaging and the full compatibility goal remain unverified.

| Saved Relation | Result | Scope |
| --- | --- | --- |
| Builder declarations | 262 nodes and 402 edges checked | Authenticated saved graph |
| Present aliases | 401 literal targets and target root identities match the observation index | Saved alias-to-root coverage |
| Missing alias | One `@electron/windows-sign` edge retained | No platform exemption inferred |
| Production lock map | 85 roots, 10 starting dependencies and 157 entries match the observation index | Planned relation |
| Copy helpers | Five committed source bodies checked; existing guarded tree-copy capabilities identified | Static reuse inventory |

## Alias Result

The [candidate](launcher-package-declared-alias-coverage-candidate-01.json), [root check](launcher-package-declared-alias-coverage-root-check-01.json) and seven small shards represent all 402 edges in order. Their flat native JSON row array is 214,572 bytes with SHA-256 `a103587912fcb37279a71a76e858de9592f8fb74152eb4844d84ad24a3c8a894`. The reconstructed declaration array is 86,500 bytes.

Every graph node matched the saved root and manifest path, name, version, byte count, SHA-256 and seven-field identity tuple in the builder portion of the 330-root index. Every edge matched the declarations derived from those authenticated node rows. For each present alias, the bounded literal link target resolves lexically to an indexed builder root with the same saved identity.

The missing edge is index 279: builder node 110, union root 183, `electron-winstaller@5.4.0` → `@electron/windows-sign`, declared under `optionalDependencies` with specifier `^1.1.2`. Its alias remains recorded as absent. An optional declaration does not establish that importing the tool or producing a Mac package will succeed.

## Production Copy Planning

The [production map](launcher-package-production-lock-root-coverage-plan-01.json) binds all 85 unique saved lock snapshot keys to production source rows and observed roots. It includes all ten starting dependencies and all 157 lock entries: 155 required and two optional. The [independent Root check](launcher-package-production-lock-root-coverage-root-check-01.json) compared every root tuple, seed and entry, plus all five native array digests.

This map records expected lock relationships. It did not observe production symlinks, resolve modules or materialize a package.

The [copy reuse inventory](launcher-package-private-copy-reuse-inventory-01.json) matches five source bodies to the current committed Git bodies. The existing `createNodeTreeCopyPorts` and `createCopyingTreeVerifier` supply guarded directory, file and literal-link operations. The exact package layout and inventory composition still need implementation and review; specific composition glue or guards may still be necessary.

The existing private-package route recursively copies the shared stage and permits registry metadata access while preparing input. The staging helper removes and replaces links, copies dependency trees and restores helper modes. Their source inspection supplies effect information; it grants no authority to execute those routes.

## Verification and Preserved Limits

The corrected join source passed syntax checking and [strong review](launcher-package-declared-alias-coverage-join-strong-review-01.json), including all three review perspectives. Source 01 overcounted the declaration array by one comma byte. Source 02 corrects that accounting and removes a redundant round-trip assertion; source 01 was preserved and never executed.

The corrected utility executed once. The actual outer tool and child both returned status 0; the child had no signal, error or stderr. Its [raw result](launcher-package-declared-alias-coverage-join-raw-01.json) was saved before status assertions. The [runner archive](launcher-package-declared-alias-coverage-runner-evidence-01.json) retains the actual return, wrapper source and syntax-only returns. These are archive evidence, not replay authorization.

Root independently checked all 402 output rows, all parent and target index bindings, all 401 present target identities, the missing edge, flat row digest, encoded byte counts and false admission flags. See the [post-result review](launcher-package-declared-alias-coverage-post-root-review-01.json). The [independent result check](launcher-package-declared-alias-coverage-independent-check-01.json) also checked all 402 rows, 401 present targets, counts, digests and missing-edge facts, with zero mismatches. It used the small saved shards and did not reopen the old graph.

The strong review report writer reached an erroneous final assertion that expected the output directory's size and times to remain unchanged after creating the report. Root authenticated and read the complete saved report independently. The exact nested writer return and status were not retained, so that status remains unknown. The [diagnostic](launcher-package-declared-alias-coverage-review-writer-limit-01.json) preserves that limit; the writer was not rerun and its failure is not behavioral RED evidence.

The 1,015,608-byte saved graph was opened for this specific new edge-to-root join. The pinned reader used 65,536-byte chunks, complete selected rows of at most 65,536 bytes, strict parser EOF, exact hashes and identities, and successful close. The whole graph was not buffered or native-parsed, and its 1,497 witness records were not retained. Post-result checks did not reopen that graph. The normal retained-file and publication-copy cap remains 65,536 bytes.

The original graph and runtime/parser payloads are referenced by their pinned identities and hashes; this checkpoint does not copy them into a new runnable toolchain. Old collector and filesystem-port source files are included as data for the schema review only. The original `.pnpm` dependency trees were not queried; only the pinned parser/runtime helper files needed for saved metadata parsing were read. No retired process or session was queried. No completed capture, test, build or stage producer was replayed. There is no new product test cycle; prior genuine TDD totals remain unchanged.

## Remaining Preparation

Next, compare saved production alias facts with the 157 expected production lock relationships. Electron payload and link admission, the complete core/stage input composition, full-stage copy cost, private production tree, receipt-chained package supervisor and bounded static bundle inspector remain open.

The observations were made at different times. This result is not an atomic or current filesystem snapshot. Source payload provenance, source projection, actual dependency resolution, production closure, tool execution, package execution and package-owner admission remain false. No package owner or package GO was created, and no acquisition, builder import, signing, app, native, GUI or installed action occurred.

The full goal remains incomplete: 37 groups, 131 clauses, exactly three exclusions and the approved extra controls.
