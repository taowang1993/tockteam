# Saved-Menu Fixture Mutation Argument Inventory

## Scope

Static source trace of the pinned `--max-capacity-saved-menus` setup path. This records the concrete arguments and data shapes reaching Node filesystem mutators; it is not a mutation-witness design, permission to run the large fixture, or a runtime observation. The source graph and line references below were read without importing or executing product code.

The recipe creates 127 source files per version: `package.json`, `icon.png`, and 125 JavaScript files (`MAX_SOURCE_FILES = 127`; benchmark lines 29–32, 114–138). In this profile the manifest and script contents are `Buffer` values, and the icon is read as a `Buffer`. The inert scripts include a throw sentinel but are not executed.

## Synchronous Filesystem Calls

| Mutator | Reachable call arguments and behavior | Source references |
| --- | --- | --- |
| `mkdirSync` | Fixture root and each source folder: `{ mode: 0o700 }`. Install and catalog roots/member directories: `{ mode: 0o700 }`. Install state directories: `{ recursive: true, mode: 0o700 }`. Bundle destination and each needed subdirectory use `createUserRaycastDirectory`, which requests `{ mode: 0o700 }`. | `scripts/user-raycast-roster-benchmark.mjs:33–35,114–116`; `src/user-raycast-install.ts:167–170,680–686`; `src/user-raycast-catalog.ts:79–84,108–117`; `src/user-raycast-file-modes.ts:30–32,58–72` |
| `chmodSync` | Only the freshly created benchmark root is explicitly normalized with `chmodSync(createdRoot, 0o700)`. Catalog `atomicWrite` also reaches promise `chmod` for the published file, separately listed below. | `scripts/user-raycast-roster-benchmark.mjs:33–38` |
| `openSync` | Source file copy: `openSync(path, 'wx', mode)` where `mode` is `0o600` or `0o700`. Directory normalization: `constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW`. Install/state temp files: `openSync(temporary, 'wx', 0o600)`. Preference temp files use the same `'wx', 0o600` form. Trusted reads use `O_RDONLY | (O_NOFOLLOW ?? 0) | (O_NONBLOCK ?? 0)`; these are reads, not writes. | `src/user-raycast-file-modes.ts:37–43,51–55`; `src/user-raycast-install.ts:152–158`; `src/user-raycast-storage.ts:31–37`; `src/user-raycast-command-state.ts:46–53`; `src/user-raycast-preference-store.ts:63–77`; `src/trusted-raycast-artifact-admission.ts:28–51`; `scripts/user-raycast-roster-saved-state.mjs:9–27` |
| `fchmodSync` | The directory descriptor opened read-only by `createUserRaycastDirectory` is still passed to `fchmodSync(fd, 0o700)`. Copied file descriptors receive `fchmodSync(fd, mode)` with the selected `0o600`/`0o700`; JSON temp descriptors receive `fchmodSync(fd, 0o600)`. | `src/user-raycast-file-modes.ts:37–43,51–55`; `src/user-raycast-install.ts:152–158` |
| `writeFileSync` | Benchmark source writer uses path form with `{ flag: 'wx', mode: 0o600 }`. In this max profile the arguments are Buffers: manifest from `Buffer.from(JSON.stringify(...))`, icon bytes from `readFileSync`, and generated JS from `Buffer.concat`. Bundle copies write a `Buffer` to an fd. Install JSON, command metadata, menu state, and preferences write serialized strings to fds without an explicit encoding argument (Node's default UTF-8 string conversion). | `scripts/user-raycast-roster-benchmark.mjs:85–95,106–138`; `src/user-raycast-file-modes.ts:51–55`; `src/user-raycast-install.ts:152–158`; `src/user-raycast-storage.ts:28–37`; `src/user-raycast-command-state.ts:43–53`; `src/user-raycast-preference-store.ts:61–69` |
| `fsyncSync` | Called with the open temp-file descriptor after writing JSON or state text, before close and rename. No extra options. | `src/user-raycast-install.ts:155–158`; `src/user-raycast-storage.ts:33–37`; `src/user-raycast-command-state.ts:48–53`; `src/user-raycast-preference-store.ts:64–69` |
| `closeSync` | Closes the descriptors opened for directories, copied files, JSON/state temp files, and trusted reads. Argument is the descriptor number only. | `src/user-raycast-file-modes.ts:37–43,51–55`; `src/user-raycast-install.ts:155–158`; `src/user-raycast-storage.ts:33–37`; `src/user-raycast-command-state.ts:48–53`; `src/user-raycast-preference-store.ts:65–66`; `src/trusted-raycast-artifact-admission.ts:34–51`; `scripts/user-raycast-roster-saved-state.mjs:10–27` |
| `renameSync` | File publication passes temporary path then final path. Bundle stage publication renames the completed temporary directory to `stage`; approval removes `previous`, moves `current` to `previous` when present, then moves `stage` to `current`. No separate destination unlink is used for file-state publication; directory rotation explicitly removes the prior `previous` tree first. | `src/user-raycast-install.ts:152–158,643–672`; `src/user-raycast-storage.ts:31–37`; `src/user-raycast-command-state.ts:46–53`; `src/user-raycast-preference-store.ts:63–70` |
| `unlinkSync` | Receipt-checked `removeRosterFixture` unlinks each recorded source file. Preference failure cleanup unlinks a temp file only when its recorded descriptor identity still matches the path. Catalog retirement also has unlink calls, but catalog removal is not invoked by this benchmark setup. | `scripts/user-raycast-roster-saved-state.mjs:64–96`; `src/user-raycast-preference-store.ts:73–78`; unrelated catalog retirement: `src/user-raycast-catalog.ts:287–307` |
| `rmdirSync` | Receipt-checked source cleanup removes the now-empty recorded directories. `createUserRaycastDirectory` uses `rmdirSync(path)` only in its failed-new-directory cleanup. | `scripts/user-raycast-roster-saved-state.mjs:88–95`; `src/user-raycast-file-modes.ts:44–47` |
| `rmSync` | Bundle copy failure cleanup and install stage/temporary/previous cleanup use `{ recursive: true, force: true }`. Storage and command/menu state temp cleanup use `{ force: true }` without recursion. A `force:true` call is still an attempted operation even when its target has already moved or is absent. | `src/user-raycast-file-modes.ts:74–76`; `src/user-raycast-install.ts:152–158,643–654,657–670`; `src/user-raycast-storage.ts:31–37`; `src/user-raycast-command-state.ts:46–53` |

### File-Mode Calculation

`userRaycastFileMode(files, path)` returns `0o700` only when `files` is a `UserRaycastFiles` instance and `files.isExecutable(path)` is true; otherwise it returns `0o600` (`src/user-raycast-file-modes.ts:4–19`). `readFiles` preserves the owner-execute bit using `(mode & 0o100) !== 0` (`src/user-raycast-install.ts:72–85`). The max-profile source writer creates all its files with requested mode `0o600`, so its copied source files take the non-executable `0o600` branch. Directory creation requests `0o700`; bundle directories and files are subsequently `fchmodSync`-normalized to the selected mode. The benchmark root also receives a direct `chmodSync(..., 0o700)`.

## Promise Filesystem Calls and FileHandle Methods

The catalog's `ensureBase`, `ownedStore`, and `publish` call `atomicWrite` with `{ backup: false, preserveDirectoryMode: true }` (`src/user-raycast-catalog.ts:79–85,108–118,241–246`). This matters for the reachable branch: backup reads and `.bak` recursion in generic `atomicWrite` are not taken, while its normal published-file `chmod(..., 0o600)` still is. `preserveDirectoryMode: true` also skips `FileHandle.chmod(0o700)` in `ensurePrivateDirectory` (`src/launcher-persistence.ts:233–247`).

| Mutator | Reachable arguments and behavior | Source references |
| --- | --- | --- |
| `mkdir` | Parent path with `{ recursive: true, mode: 0o700 }`, then selected directory with `{ mode: 0o700 }`; `EEXIST` is accepted for the latter. | `src/launcher-persistence.ts:233–247` |
| `open` | Directory handle: `constants.O_RDONLY | (HAS_NOFOLLOW ? NOFOLLOW : 0)` in `ensurePrivateDirectory`; `constants.O_RDONLY` in directory sync. Temp file: `constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (HAS_NOFOLLOW ? NOFOLLOW : 0)`, mode `0o600`. | `src/launcher-persistence.ts:224–247,266–275` |
| `FileHandle.writeFile` | `contents` is the `atomicWrite` JSON string, with explicit `'utf8'`. | `src/launcher-persistence.ts:250–274` |
| `FileHandle.sync` | No arguments; called on the temp file and on the directory handle for durability. | `src/launcher-persistence.ts:224–230,269–275` |
| `FileHandle.close` | No arguments; closes directory handles and file handles after write/sync, with a best-effort optional close in `atomicWrite`'s `finally`. | `src/launcher-persistence.ts:224–230,239–247,269–279` |
| `rename` | Two paths, temporary file then published catalog/member/pending/selected target. | `src/launcher-persistence.ts:266–275`; catalog call sites above |
| `chmod` | Published path with numeric mode `0o600` after rename. | `src/launcher-persistence.ts:269–275` |
| `rm` | Temporary path with `{ force: true }` in `atomicWrite`'s `finally`; no recursive option. | `src/launcher-persistence.ts:276–279` |

## Receipt and Reachability Notes

- Source replacement happens only after `writeSource` captures `sourceSnapshot`; v1 files are removed through `removeRosterFixture` before the v2 source tree is written (`scripts/user-raycast-roster-benchmark.mjs:185–200,223–230`). That helper re-captures and exactly compares its receipt, then unlinks only listed files and removes listed empty directories (`scripts/user-raycast-roster-saved-state.mjs:30–61,64–96`).
- `captureRosterFixture` opens files with numeric `O_RDONLY | O_NOFOLLOW | O_NONBLOCK` (with zero fallback for unavailable flags), retains path, dev/ino/uid strings, numeric mode, ctime, kind, byte count and SHA-256, and bounds inventory at 100,000 entries and depth 24, each file at 16 MiB, and total file bytes at 5 GiB (`scripts/user-raycast-roster-saved-state.mjs:8–61`). These are inventory limits, not a bound for an operation-event log.
- `createUserRaycastDirectory` opens the just-created directory using `O_RDONLY | O_DIRECTORY | O_NOFOLLOW`, validates the descriptor identity, and then calls `fchmodSync(fd, 0o700)` (`src/user-raycast-file-modes.ts:29–47`). A read-only-open descriptor therefore does not mean the operation is read-only.
- The recipe does not call catalog removal, install recovery/removal, export, or the generic atomic-write backup branch. No uncalled mutator behavior is included as a reachable requirement here.

## Source Pins

| Source | SHA-256 |
| --- | --- |
| `work/saved-menu-comparison-fixture-writes-review.md` | `15b4cfa7430bb28208bcd1fe4f0d292c036de897cfa65cd7eaad4dad3dfc5b51` |
| `scripts/user-raycast-roster-benchmark.mjs` | `0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9` |
| `scripts/user-raycast-roster-saved-state.mjs` | `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0` |
| `src/user-raycast-install.ts` | `85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010` |
| `src/user-raycast-catalog.ts` | `6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4` |
| `src/user-raycast-file-modes.ts` | `a64e9d5b51600db55dc929aabb4dfdc99c1417fa095c502527a9b7abf68549af` |
| `src/launcher-persistence.ts` | `9f8c780671d9ddd69f7a1ed13b7818871070db2a5ce98d3918259d7574d926f3` |
| `src/user-raycast-storage.ts` | `2702be8819a6357bdd367dfb3193285498124f28879bfaaf759cc0b3e1a46dd2` |
| `src/user-raycast-command-state.ts` | `b40103597dd1e96c9554f5493c7e62b4e915917b8d9a06984c750bce6045e383` |
| `src/user-raycast-menu-state.ts` | `b982aeb63f6c07aa48bf623bf84f4cb11f8f8fed2c5315ea811bad59cdb5c489` |
| `src/user-raycast-preference-store.ts` | `22bf1bbd866afaca5f4bcb7b88bcf1bff87b037bc5a92d1f7d3fdd051c91799e` |
| `src/user-raycast-owned-directory.ts` | `69aa4357531040bb63426f314e56ec45e74321cab8acf4b8dd6d1f4241f2dea7` |
| `src/trusted-raycast-artifact-admission.ts` | `7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5` |
