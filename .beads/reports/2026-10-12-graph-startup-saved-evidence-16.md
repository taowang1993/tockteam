# Graph Startup Saved-Evidence Investigation .16

## Outcome

**Startup remains blocked. No repair has been justified or applied.** The saved failure occurs in macOS loader startup for `/usr/bin/env`, before Node, the inert helper bootstrap, or Graph runs. TockTeam was not opened and no safety protection was changed.

The new source/saved-data pass establishes useful boundaries, not a working runtime:

- The original packet declares general Mach-service lookup and system-query access. An explanation based simply on those declarations being absent is unsupported.
- File-read access is scoped, not a simple unrestricted declaration. This alone does not identify a blocked path or prove any denial.
- Apple's published header names namespace `35` (`0x23`) as `LIBIGNITION`, consistent with the saved `ignition_halt` / `boot_boot` frames. Published dyld source calls `ignite()` in `CacheFinder`.
- **No reason-specific payload was detected in the inspected allowlisted fields.** Neither reason code `2` nor the namespace identifies the failed resource or permission. Code `2` must not be treated as POSIX `ENOENT`.

The public sources are **not an exact macOS 26.6.2 / build 25G83 match**. They do not supply the missing LIBIGNITION code-2 explanation. `.15`'s `log: Cannot run while sandboxed` is that utility's self-report, not the original loader's diagnosis.

## Scope and Saved Data

User approval was for investigation while keeping TockTeam closed and all protections unchanged. This pass used source, public source research, and a separately reviewed projection of three existing pinned files. No new OS log query, process census, job action, helper startup, crash scan, app/browser, build, screenshot, publication, or custody transfer occurred. No earlier allowance was retried or reset; no owner/helper replacement, reload, capability borrowing or launcher fallback occurred.

The bounded saved reader checked owner, regular-file/single-link status, no-follow descriptors, before/after metadata, exact sizes and hashes. It verified the original final-record anchor and recorded actor birth/parent association. Only constant labels, numbers and booleans were displayed; private policy strings, environment values, census arguments, crash text and unrelated metadata were not displayed. Failure paths emit a fixed refusal instead of input-valued parser/assertion diagnostics.

Observed saved values: PID `42318`, parent `38277`, `SIGABRT`, namespace `35`, code `2`, flags `582`; one prepare send and zero release sends. Top-level declarations: deny-default, process, Mach lookup and sysctl read present; simple unrestricted file read absent. **These are policy declarations, not evaluated/effective permissions or proof of actual access.** Appended GUI denials and filesystem path matching still matter.

The pinned launcher source (`jobs.cjs:77–80`) places `/usr/bin/env` after sandbox establishment. This is a source observation, not a new kernel-order or policy-effect attestation. Installed helper code was read, not imported or changed.

## Confirmed Diagnostic Source Findings

**Total confirmed findings: 2, both fixed before the new saved-data projection. Zero confirmed original startup causes or product bugs.**

1. **P2 — Text inside policy strings/comments could masquerade as a permission declaration.** Impact: the first regex could count `(allow mach-lookup)` embedded in a quoted pathname, or a commented grant. Affected path: `/private/tmp/graph-startup-source-investigation-16.noindex-epEWNJ/saved-facts.cjs`. **Fixed and source-verified:** bounded lexical inspection ignores strings/comments, distinguishes top-level from nested forms, and rejects malformed quoting/parentheses without evaluating policy. Exact regressions went from 3 passed/2 failed to 5/5 passed.

2. **P2 — A launch-order verification label lacked evidence in the saved-reader check.** Impact: an unconditional label could imply that pinning the packet/crash/journal also verified launcher ordering. Affected path: `/private/tmp/graph-startup-source-investigation-16.noindex-epEWNJ/verify-existing-inputs.cjs`. **Fixed and source-verified:** removed the unsupported label. Prior source reading is separately attributed above; no runtime claim was added.

Independent source review cleared the revised bounded projection before its one saved-data run. Independent safe-outcome review found zero new scoped issues and retained the original-cause/permission/runtime limitations.

## Checks

Final pure/source fixture check: **5/5 passed, 44.362250 ms**. Earlier baselines and regression receipts remain separate. Syntax passed. The actual saved-input projection passed its assertions and emitted the sanitized metadata described above. **No native reproduction or feedback loop was established; the original failure has not been rerun or fixed.**

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-startup-source-investigation-16.noindex-epEWNJ/saved-facts.test.cjs
```

Read-only saved projection already performed, not a startup/retry instruction:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node /private/tmp/graph-startup-source-investigation-16.noindex-epEWNJ/verify-existing-inputs.cjs
```

New private source, safe metadata and public research receipts:

```text
/private/tmp/graph-startup-source-investigation-16.noindex-epEWNJ
```

Public source references:

- [XNU reason header at f6217f8](https://github.com/apple-oss-distributions/xnu/blob/f6217f891ac0bb64f3d375211650a4c1ff8ca1ea/bsd/sys/reason.h), version `12377.1.9`, SHA-256 `9ebd75ba6afd899dc096f7cf6e82c391d38afbc29d5d2e14b3ce652e3873a6ec`.
- [Dyld ProcessConfig at fd8d0c4](https://github.com/apple-oss-distributions/dyld/blob/fd8d0c4d52320ebf64db34f3cb280310d905c5ae/dyld/DyldProcessConfig.cpp), version `1378`, SHA-256 `904df8949879c2949598211cbff61d5a1e3dc8907acecc6f789e21d2cbade70e`.

The public header labels `582 = 0x246` as generated crash report/from userspace/consistent failure/abort. These are recorded flag labels, **not a demonstrated deterministic reproduction or permission diagnosis**. A public LIBIGNITION repository lookup returned 404. Older public binary-string examples were background only, not exact-build evidence. No native engine, dependency, agent tool or user configuration was installed or changed.

## Preservation and Next Evidence Gate

All `.7/.10/.12/.13/.14/.15` inputs, journals, grants and custody remain frozen. The actual `.10` packet, CJS, shell and invoker hashes match the original helper's memory-only handback. The five `.10`–`.15` journals, six installed helper sources and G2 proof/test hashes remain unchanged. No settings, shared outputs, index, commit or push changed.

The remaining need is a **reason-specific OS record associated with the original failure**. The smallest proposed external input is a private, narrowly selected macOS system-log export around **2026-10-12 10:23:20–10:23:22 +0800**, tied to PID `42318` / loader startup. It may be absent or insufficient; another empty record would not prove no denial. User-provided existing evidence is preferable to another identical retry or guessed permission change. Any collection outside the restricted helper needs separate explicit scope; this report neither authorizes nor performs it. New input must be bounded, associated and privacy-filtered before display.

`.16` and the original-cause investigation remain blocked. Graph build, real-app verification, the four required captures, cleanup/publication, acceptance and custody release are still pending. No full local-binary decompilation or native startup check was performed.
