# Linux Launcher Checks

All eight tests selected from the earlier Mac skip list passed on Linux ARM64. The run used `8270e79991a9cfebbcbf86cd3dd66faa5fb7cc19` at 23:56 on December 17, 2026 in Shanghai. It covers six Trash behaviors, the custom browser’s path handling and the rejection of the macOS-only foreground file picker. The last test intercepted child creation and verified zero launches.

[The test output](tests.tap) lists each result. [The run record](result.json) identifies the source, test files, kernel and package hashes.

## Method

An isolated Apple Virtualization guest booted a Debian 6.1.0-50-cloud-arm64 kernel and an in-memory filesystem. No network device, persistent disk or host folder was attached. Node 24.20.0 ran as user 1000 with a fresh temporary home. The check verified the test file hashes in the guest, required the eight exact names with no skips and checked that the temporary directory was empty before poweroff.

On Linux with the project dependencies available, run this selection from the repository root.

```sh
JITI_FS_CACHE=false node --test --test-concurrency=1 --test-reporter=tap \
  --test-name-pattern='^(?:Linux Trash capability stays fail-closed when an open root is moved outside|Linux trash deletion is bounded, home-derived, and no-follow|Linux trash deletion observes cancellation and does not leak descriptors|Linux trash deletion rejects a symlinked fixed directory|Linux trash deletion skips symlinked queued directories and preserves outside entries|Linux trash deletion unlinks only the in-trash hardlink and skips special-looking links|custom browser keeps POSIX anchored revoke paths from falling back to a swapped raw parent|foreground FilePicker mode rejects unsupported hosts before child spawn)$' \
  tests/launcher-os-trash.test.ts tests/launcher-custom-browser.test.ts tests/launcher-packaged.test.ts
```

## Limits and Cleanup

An earlier download timed out. Three setup trials exposed missing files in the temporary image. A fourth ran all eight tests but left the loader cache in the temporary directory. The final run supplied the original missing files and disabled the loader’s disk cache. Only the final run counts. Every guest powered down, all supervised processes stopped and both temporary roots were removed.

This is local evidence for the recorded revision. The earlier Mac suite used a different revision. Its totals remain separate. Hosted CI, a live speech provider and native file selection were outside this run.
