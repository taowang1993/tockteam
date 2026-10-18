# Graph Startup Read-Only Log Extract .17

## Result

**The approved read-only query ran successfully and returned no matching visible records. The original startup cause remains unknown; Graph is not complete.**

The user approved collecting a small macOS error-log extract, keeping TockTeam closed and all safety settings unchanged, and delegated routine choices without further permission questions. This separate collection did not reuse or reset any prior startup/diagnostic allowance.

One `/usr/bin/log show` invocation read existing records for **2026-10-12 10:23:20–10:23:22 +0800**, restricted to PID `42318` and corresponding kernel/sandbox/Libignition messages. Explicit timezone offsets bounded the input interval; UTC formatted output. `--info --debug` included existing records normally hidden by the default display. Those options did not enable or alter logging preferences. No `config`, `emit`, `stream`, archive collection, elevation, exemption or sandbox bypass was used. The command ran through existing ordinary Parent execution authority, not the historical restricted helper or its capability endpoints.

The utility, PID `82718` under collector `82717` / parent `82707`, exited **0**, without a signal, spawn or timeout error, after **1836.098583 ms**. Its stdout was 2 bytes (an empty JSON array); stderr was empty. The owned direct child exit and stdio closure were observed. No post-exit numeric PID/group signal was used. **Unobserved descendants are not excluded by these observations.** Separate outside caller exit status remains **unknown/null**, not an invented zero.

No app, browser, startup retry, original-job control, build, screenshot, publication, custody release, settings change or permission widening occurred. Original actor IDs were not probed or signaled. TockTeam was not launched.

## What the Empty Result Means

This exact query found no visible matching records. It does **not** prove no event was logged/retained elsewhere, no denial occurred, or a particular policy/launcher fix is correct. It does not explain the original pre-Node `/usr/bin/env` abort. No startup reproduction or native bug feedback loop was attempted, and no speculative repair was applied.

## Confirmed Collector Source Findings

**Total confirmed findings: 4, all fixed before the single OS query. Zero confirmed original startup causes or product bugs.**

1. **P1 — Post-reap numeric group signaling could affect unrelated processes.** Impact: the first collector could signal a reused group after its direct child was reaped. Affected path: `/private/tmp/graph-startup-log-extract-17.noindex-ZuiUyt/collect.cjs`. **Fixed:** removed all numeric/group probes and signals; Node's managed timeout/output limits operate only on the pending owned child handle. Source guard and completion fixture passed; no descendant-containment claim follows.

2. **P2 — Cleanup failure could discard the completed capture.** Impact: a cleanup exception could skip retaining the sole returned output. Same affected collector path. **Fixed:** bounded returned buffers are privately retained independently of closure classification. An unresolved-closure mock confirms retention without public payload leakage.

3. **P2 — Foreign emitters could be misattributed from message text.** Impact: another process could mention the historical PID and appear to be the loader or sandbox. Affected path: `/private/tmp/graph-startup-log-extract-17.noindex-ZuiUyt/project-log.cjs`. **Fixed:** association requires the reported historical PID and exact actor image, or an explicit OS emitter image/PID with an anchored historical-PID message. Foreign emitter fixtures are rejected. This is recorded metadata association, not independent kernel/birth attestation.

4. **P3 — Sub-millisecond events beyond the end could be admitted.** Impact: millisecond truncation admitted an event one microsecond outside the interval. Same affected projector path. **Fixed:** BigInt microsecond comparison; exact end accepted, one microsecond beyond rejected.

Independent review cleared all four corrections and found zero new scoped findings before collection. The original pure baseline was **0/5**. Exact correction regressions were **7/11 with four failures**, then **12/12 GREEN**; final source/mock/private-fixture suite passed **12/12 in 95.928208 ms**. These are collector checks, not original-startup or Graph acceptance.

## Privacy and Evidence

The new private directory is owned `0700`; payloads are exclusive no-follow `0600` files, flushed and closed. An exclusive spent-invocation slot prevents reuse. Isolated command HOME avoids user `.logrc`; no Electron/Chromium or Keychain interaction was involved. Raw log dictionaries, messages, arguments, paths and machine identifiers were never displayed. The bounded projector emits only recognized constants/codes/resource classes; rejected-input failures use fixed metadata-only refusals.

A separately reviewed saved-data reader passed stable owned-file/no-follow/link/mode/size/hash checks for the exact 2-byte stdout and empty stderr, checked recorded status/closure and reviewed source hashes, and emitted constant safe metadata. The summary is a local recorded result, not an independent execution/birth/kernel anchor. No native action followed this check.

Private source, safe metadata, receipts and unpublished raw artifacts:

```text
/private/tmp/graph-startup-log-extract-17.noindex-ZuiUyt
```

- Stdout SHA-256: `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`.
- Stderr SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.
- Executed collector SHA-256: `29bb37718dc518fd48c2a53edfabda8d094ee05f10bf1b49425f16d44111ef43`.
- Projector SHA-256: `5a5277732be3730836deb4b952030f79c14cff406e8c25e47685988b086b32ec`.

Exact final source check:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-startup-log-extract-17.noindex-ZuiUyt/{project-log.test.cjs,collect.test.cjs}
```

Saved-data check already performed, not another OS query:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node /private/tmp/graph-startup-log-extract-17.noindex-ZuiUyt/verify-saved.cjs
```

## Preservation and Remaining Blocker

All prior `.7/.10/.12/.13/.14/.15/.16` sources, evidence, spent allowances and historical custody remain frozen. Final hashes of the five `.10`–`.15` journals, six installed helper sources and G2 proof/test match their prior pins. No staged files, commit, push, shared artifacts, user settings or original protection source changed.

`.17` completes only its read-only collection scope. `.11/.16` still lack a reason-specific original-startup diagnosis. Graph's build, real-app verification, four screenshots and publication/acceptance remain pending. This evidence supports no permission change, startup retry, app launch or alternate execution route. No further permission question or native fallback was issued.
