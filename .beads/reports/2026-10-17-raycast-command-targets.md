# Approved Sibling Command Snapshots

## Result and Boundary

`tockteam-qwzg.8.13.1` completes one private Host foundation for command dispatch. Source checkpoint: `a2cc50ae`. The public `launchCommand` feature, parent `tockteam-qwzg.8.13`, multiple installations, inter-extension launches and the full goal remain open.

The existing install snapshot and Manager start methods accept an optional command name from the same approved bundle. They authenticate the persisted primary selection and approved full-bundle digest first, then resolve the requested command from those exact copied bytes before creating a snapshot. The saved selection, manifest, trust record and existing state/support/cache paths do not move or change. Default callers continue to launch the saved primary command.

No renderer request, namespace selector, new IPC channel, public SDK function or automatic execution was added. Preload and Host argument-request checks explicitly continue rejecting injected `command`/`selectedCommand` fields. The change is six production insertions and four removals across the existing two owners, not a new dispatcher or plugin system.

## Test-First Evidence

- The initial snapshot check failed with **primary instead of sibling**. Unknown targets were also silently ignored. Two RED failures reproduced the missing target behavior; disablement/corrupt-selection/changed-byte protections already passed.
- After the snapshot seam was implemented, three real-child tests failed because Manager still ignored the target and imported the fixture primary. The missing target request incorrectly spawned a primary child as well. Those owned groups were stopped.
- Passing the target through the existing Manager seam made all cases pass. Required arguments and expected digest are checked before child import; absent/unbuilt/unsupported/malformed targets create no snapshot and invoke no accessors. A menu target without its required icon remains unavailable.

Final focused result: **6 passed, 0 failed, 0 skipped**.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-command-target*.test.ts
```

Three actual first-party groups in the final focused run—**81147, 81149, 81151**—proved a no-view sibling, a view target and a replacement view target. Each is closed in teardown and its process group returns ESRCH. No real native effect, GUI, account, clipboard or Keychain operation occurs.

The target receives its own entry-point name/mode, command preference precedence, immutable exact arguments/context/fallback text and launch type. View normalization remains user-initiated; no-view retains an explicit background type. Existing extension storage remains shared as intended, while subtitle metadata changes only the target command. Caller mutation after start does not alter delivered values. Primary selection/trust bytes and primary subtitle are unchanged. Busy ownership cannot be bypassed by choosing another target; the wrong window cannot close the active owner, and a retired session cannot send into a replacement.

## Related Verification and Review

The combined install, argument, launch, metadata, runtime and bundled descriptor/IPC/namespace/effect/projection/process selection passes **87/87**, no skips. It includes the six focused checks; counts are not additive.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-command-target*.test.ts tests/user-raycast-argument-contract.test.ts tests/user-raycast-argument-ipc.test.ts tests/user-raycast-install.test.ts tests/user-raycast-command-metadata-*.test.ts tests/user-raycast-runtime.test.ts tests/user-raycast-launch-input.test.ts tests/user-raycast-launch-context.test.ts tests/trusted-raycast-descriptors.test.ts tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-namespaces.test.ts tests/trusted-raycast-effect-callback.test.ts tests/trusted-raycast-projection.test.ts tests/trusted-raycast-process.test.ts
```

**Confirmed review findings: 0.** Parent self-review checked target resolution against the same immutable file map, original selection authentication, full-digest admission, no path/coercion authority, default-call compatibility, target-owned environment/preferences/metadata and unchanged data locations. No separate independent review is claimed for this six-line source addition. The RED checks describe missing foundation behavior, not five independently confirmed pre-existing product bugs.

`pnpm run typecheck` still exits **2** with exactly **15 unrelated TockTutor/Graph diagnostics in six test files**, none added by this slice. The gate is not waived. Scoped whitespace checks pass. CodeGraph remains stale (last observed status: 232 added / 92 modified / 269 removed; built by v1.6.0), so source was inspected directly rather than claiming fresh indexed-source evidence.

Logs: `/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-command-target.noindex-jAIhDI/{focused,regressions,typecheck}.log`.

## Remaining Work

This does not launch a command from another command yet. A source-session-bound public SDK transport, full command/lane coordination, foreground UI handoff, background/menu behavior, multiple approved installations and inter-extension approval/namespace resolution remain under `.8.13`. The existing metadata screenshots retain their own captured source pins; this private foundation does not silently refresh them. There was no browser-visible UI change, shared build/stage, installed smoke, push or full-goal completion.
