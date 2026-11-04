# Independent Private Package Boundary and Helper Contracts

The preparation now specifies an independent packaging boundary. The original helper and private wrapper remain unadopted. Bounded source evidence shows why their input preparation, signing hook and static inspector cannot be treated as an inert interface. No application input, package owner, acquisition, build, signing, app, native, GUI or installed acceptance was performed.

The source base is `eea8d0b9b14c53a3ae49bc5d71cdebd5f5ac5648`. Product `0745183c`, CPU source `c707508c` and evidence `b31718ba` remain unchanged. Beads `tockteam-qwzg.10.5.12.11` stays in progress for preparation. The full 37 groups and 131 clauses, exactly three exclusions and approved extras remain incomplete.

## Contract Findings

The five reviewed functions and initialization support these finite findings:

- Darwin/arm64 selects the macOS and ARM64 builder symbols. Their actual tool export values have not been loaded.
- The legacy pre-deploy manifest has 19 fields for this root: it removes `build` and `devDependencies`, has no root `peerDependencies` to remove, retains `files` and `scripts`, and adds `packageManager: pnpm@11.21.0`. The earlier 16-field manifest remains an explicit new proposal. The three differences are `files`, `scripts` and `packageManager`; the final deployed manifest and effective selection are unknown.
- The builder recipe preserves the root `afterPack` hook while setting `mac.identity` to null. The unchanged private wrapper also sets signing and notarization flags without removing that hook. The saved 822-byte hook calls `codesign` on Darwin without an explicit timeout.
- `createPackageInput` copies and writes files and invokes `pnpm deploy --prod --legacy`. This bridge will not be invoked by the independent path.
- `staticOnly` skips the bundled Node launch in `inspectPackage`. Importing the original module still loads dependencies and reads package, contract and Main source files.

The independent boundary will supply its own target/configuration/inspection/locator interfaces, exclude the legacy signing hook, and handle signing only in a separately reviewed owned phase. Application file selection and physical source and destination admission remain unresolved.

## Partial Inspection Evidence

Eight additional helpers were captured as textual candidates. The legacy locators return the first match, stop beyond depth eight, and suppress directory read errors; they do not establish unique selection. The ASAR header reader permits a buffer up to 64 MiB and decodes JSON without a fatal UTF-8 check. That limit is not adopted by this preparation.

Archive inventory checks depend on the release contract, asset hashes, notice rows, unpacked runtime entries and additional readers. The extra-resource check verifies named roots and performs a vendor-name scan limited to depth two and 4,096 entries. It can report a false forbidden-source flag after a read error or a traversal limit. It does not attest the complete resource payload.

`asarEntry`, `readAsarBuffer`, `assertNoticeRows`, `sha256`, `canonicalPath`, `pathContained` and the release contract still need their own bounded review. No complete static inspector, canonical-path guarantee, executable selection or package readiness is claimed.

## Observation and Failure History

The helper remains 69,722 bytes, Git blob `a552a2d1a328927ec9634570ec4ad5e849ba5114`, SHA-256 `8acef3d3a7886b8ecce0a9d24b31f923de64d53785dbf3548d76f8bd841fd080`. Each approved body pass used one 8,192-byte input buffer, full source and ancestor identity checks, Git and SHA hashes, fatal incremental UTF-8 roundtrip, EOF and close checks. Raw evidence was saved before final assertions.

The first body pass completed as `3b2a2b`, retaining 8,622 new UTF-8 bytes including names and initialization. The eight-helper pass completed as `d01d78`, retaining 8,352 more. Together with the earlier 3,570 header bytes, cumulative retained text is 20,544 of the 44,000-byte phase budget. Closing braces are textual boundaries; Root fully read all captured candidates. The original module was never imported, evaluated, syntax checked or run. Both body observers are spent.

Three draft/preflight errors are preserved and are not RED evidence: a V8 uniqueness check stopped assembly before I/O; the first inspection reader used its new output path as the prior input and failed `ENOENT` before opening the source; a correction writer called the wrong helper name after saving history and before changing the observer. The corrected observer binds every input field to its authenticated scope. Strong review confirmed that the failed preflight did not consume the source pass.

Simplification, security and hardening, and performance reviews cover the scopes and final observers. Existing six-of-six collector checks were not rerun; genuine cycle counts remain 48 global and 35 current-private. The earlier whole-buffer peer incident remains a violation and unadopted.

All whole inventory, final selection, dependency resolution, projection, provenance, closure, application copy, package, owner and full-goal flags remain false. Normal retained-file limits remain 65,536 bytes. No old producer, test, build, stage refresh, profile, human interaction or payload census was replayed for this checkpoint.
