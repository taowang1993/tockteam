# Owned Source Policy for Private Verification

The historical verification-input policy now names all **207 admitted first-party CPU files and 18 directories**, totaling 66,656,576 file bytes. It preserves their exact descriptors and array indices, adds three historical file requirements outside that set, and records a proposed sixteen-field application manifest. The policy is a candidate for the first private verification pass. Current source identities, payload seals, complete physical inventory, copying and packaging remain unadmitted.

The decision base is `03b5bf54eeaa0c9995da84c6a687df00a4e05a26`, Beads `tockteam-qwzg.10.5.12.12`. Product `0745183c`, CPU source `c707508c`, CPU evidence `b31718ba` and stage refresh `4b372488` remain unchanged.

The admitted CPU set retains compiled plugin bundles and map outputs whose transitive runtime references have not been exhaustively classified. The earlier 19-rule literal/trailing-/** comparison remains a separate 149-file, six-directory view. Adding the ten exact manifest paths to that view would produce 154 CPU files; that still leaves compiled plugin outputs outside it. Retaining the complete admitted set is an explicit conservative policy choice. It does not assert Electron Builder pattern semantics or establish runtime closure.

| Requirement | Recorded Treatment |
| --- | --- |
| CPU Outputs | Exact 225 historical rows: 207 files, 18 directories, all original fields and source indices preserved |
| Historical Files Outside CPU Output | bin/tockteam, client.d.ts and host.d.ts retain their existing authority rows and seals |
| Application Manifest | A separate 1,848-byte value preserves sixteen exact root fields, nested exports/nulls and DSH metadata, and ten literal dependency declarations |
| Root Licence and Notices | LICENSE and THIRD_PARTY_NOTICES.md remain required and unsealed |
| Resources | Five source-to-destination mappings, four unpack prefixes and the Mac icon remain separate requirements |
| Dependency Selectors | Existing candidates and unresolved Windows-sign alias 279 remain unadopted as physical wiring |

The generated manifest value omits `files`, `scripts`, `devDependencies` and `build`, and adds no `packageManager`. Its sixteen fields match the previous proposal exactly. The nineteen-field legacy predeploy form remains a distinct contract. No app-input directory or actual app-input/package.json was created, and neither form establishes final builder configuration. DSH injection identifiers remain configuration rather than inferred dependencies.

The resource record preserves the original five mappings: the two named staged runtime families, PNG icon, CLI bundle, CLI package metadata and filtered bin directory. The four named `asarUnpack` prefixes and Mac icon are also retained. Source and destination paths remain distinct from application-root requirements. The owned route must omit the root `afterPack` hook and avoid spreading the root build configuration. Signing, tool-target exports and an executable packaging route remain separate future decisions.

Four pinned OWN metadata snapshots supplied 79,712 input bytes, with a largest file of 35,153 bytes. The unchanged retained-file cap is 65,536 bytes. One reviewed producer created five exclusive metadata files totaling 61,416 bytes; the largest is the 44,463-byte CPU descriptor record. It queried no current package source or dependency inventory, package payload, old graph or stage archive. The required pinned Git HEAD and worktree cleanliness checks ran. No product or third-party module was loaded.

Actual first-and-only execution `24d8ad` returned outer/child zero. Its 7,027-byte raw receipt was saved before acceptance assertions. Root checked the five output pins and independently compared every CPU row, the entire manifest value, all three outside-CPU authority rows, all resource mappings and unpack prefixes, the unresolved alias and the false admission flags against the saved inputs. This is complete programmatic metadata comparison using Root-owned I/O, not an independent filesystem observation.

Root and the strong reviewer applied code simplification, security and hardening, and performance optimization to the architecture, scope, producer, syntax receipt and saved outputs. No material findings remain for this finite candidate. Draft schema-placeholder and unnecessary-helper corrections happened before writing or executing the producer and are not test RED evidence. No new tests were added for this reversible metadata projection; cumulative genuine counts remain 60 global and 47 current-private. Runtime path, version, environment and identity were checked without a fresh binary body-hash claim.

The next operational step is a separately reviewed, bounded read-only inventory for this chosen verification set, with current root/directory identities, exact names and source seals, and evidence for the two unsealed root files. Dependency/tool trees, staged resources, destination verification, full inspection, package ownership and execution require their own remaining evidence. No completed producer, test, build, stage refresh or human step may be replayed merely for a checkpoint.

All whole-inventory, final effective selection, dependency resolution, source projection/provenance, physical closure, destination, copy, complete-inspector, package, owner and whole-goal flags remain false. The full 37 groups / 131 clauses, exactly three exclusions and approved extras remain incomplete. Native/GUI/installed/provider/fidelity/release acceptance and the saved 735.324 ms issue remain open; the administrative goal state stays paused.
