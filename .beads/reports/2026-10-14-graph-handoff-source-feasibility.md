# Graph Handoff Source Feasibility

## Result

The user's new “Sure, do it” authorizes handoff repair and a fresh safety check. Source review has identified a conflict with the retained requirement not to modify frozen helpers: the current managed runtime's real session filename cannot satisfy the unchanged capture reader's literal ID/filename rule. A focused release of the **current live-source session-binding contract** is needed before mutation or a useful fresh check. This is not an SDK bug or a native acceptance result.

No new managed owner, job, display inspection, Electron app, browser or capture was started in this follow-up. No runtime SDK module was imported, no session/log body read, no old owner queried or controlled, and no pathname was renamed, linked, mirrored or adopted. Existing run roots, deadlines, source snapshots, receipts and historical PID 48389 remain unchanged. Raycast remains separate.

## Confirmed Finding

**Total confirmed findings: 1, unresolved.** This is one connected verification compatibility defect, not a confirmed Graph product bug.

1. **P2 — The verifier assumes the CLI session layout, but fresh native managed sessions use an explicit fixed filename.** Impact: the first Stage 0 metadata reader found zero direct timestamp/UUID leaves; merely finding the real nested file would still fail the frozen handoff before READY. Affected paths: the frozen run-specific `owner-readiness.mjs` under `graph-desktop-owner-24.noindex-gKo44v`, and `scripts/tocktutor-graph-capture-handoff.mjs:69–72`. **Status:** source-confirmed, independently reviewed by session `01a11737`; no fix, new regression test or fresh native check yet because current live-source binding mutation authority needs clarification. No positive source-owner, kernel-owner or display evidence is inferred from source review.

## Source Evidence

The prescribed historical Pi 1.0.4 docs path is no longer present. Filename-only discovery located the installed Pi 1.2.0 documentation and implementation at:

```text
/Users/taowang/Library/pnpm/global/v11/b336-18de35c3619022d8-0/node_modules/.pnpm/@earendil-works+pi-coding-agent@1.2.0_@aws-sdk+credential-provider-node@3.972.86_@smithy+signature-v4@5.7.4_ws@8.22.0/node_modules/@earendil-works/pi-coding-agent
```

The package was read, not loaded or executed. Its current source is not attestation of any previously launched owner's mapped image.

- `pi-subagents/docs/tool-reference.md:120` documents `options.sessionDir` as the session-log directory override. It supplies no public native-fresh filename override.
- `pi-subagents/src/api/preflight.js:385–388` constructs the managed leaf as `path.join(sessionDir, "session.jsonl")`.
- `pi-subagents/src/runs/background/async-execution.js:1951` passes that explicit session file to the native child step.
- `pi-subagents/src/runs/shared/child-launch.js:64–73` gives an explicit file precedence over directory storage.
- `pi-subagents/src/runs/shared/child-session.js:412–419` opens file storage through `SessionManager.open(launch.storage.sessionFile, undefined, launch.cwd)`.
- Pi 1.2.0 `dist/core/session-manager.js:665–688` initializes a genuinely new UUID but then preserves the explicit filename. Therefore `session.jsonl` is a legitimate live SessionManager file, not necessarily a separately named export or mirror.
- The frozen `waitForGraphStatus` requires the actual canonical `grant.sessionFile` to end in `_${grant.sessionId}.jsonl`, where `sessionId` has 36 UUID characters. No legitimate ID can make the fixed leaf `session.jsonl` satisfy this predicate. Later canonical-path, UID, singleton and FD identity checks also prevent safe relabeling of that leaf.

Documented `ExtensionContext.sessionManager.getSessionId()` and `.getSessionFile()` can supply the actual native session binding through a normally loaded metadata-only hook. They do not, by themselves, satisfy or change the frozen predicate. No public runtime hook or new extension has been implemented or loaded.

Relay `01a13792` independently completed source-only feasibility review for pi-subagents 0.78.0/Pi 1.2.0. The public schema has no session-file/name/ID override; native executor lines 7145–7178 always choose `<dispatch ID>/run-0/session.jsonl`. Its status `sessionId` is the parent's routing namespace, not the actual child's SessionManager UUID; a directory UUID is not that UUID either. Only the documented live getters supply the bodyless identity binding. Source review cannot turn prior managed output into a current owner receipt.

## Safe Repair Boundary

If explicitly released, replace filename inference in the **current** reader with independently bound actual SessionManager ID/file metadata for the execution owner. Keep every historical frozen copy/root intact. Do not merely remove the binding check or accept arbitrary basenames.

All existing canonical UID/singleton/no-follow and held-FD identity checks, EOF/history exclusion, append monotonicity and finite byte/line/record/deadline bounds must remain. Preserve exact direct fresh tool-call/result pairing, actual native owner/birth/revision/display/request checks, original attempt/work/cleanup budgets and public owned cleanup. No fork, raw SDK/session construction, alternate execution mode, pathname fabrication or old-owner reuse is an approved workaround.

A genuine fresh bounded check follows only after a reviewed source fix and a separately pinned current gate task. Electron remains closed until all required gates pass. The four screenshots and `.24` Graph acceptance remain pending.

## Unchanged Source Pins

Read-only SHA checks matched the four retained guard digests. Current repository helper pins:

- `tocktutor-graph-capture-handoff.mjs`: `93b62030bebba4fced5e6bc89d133fb3f5608e78863e4c2e72cf3deee8a32bef`
- `tocktutor-capture-artifact.mjs`: `4952e5402fdb8fcc7a0ab1712e4f7a6e9734b02ffc43fdc1cae60a7a5a5b7504`
- `tocktutor-graph-queries-proof.mjs`: `24d318077729c6b45f7772fd1ee49c5b0576c0b63ab9f8fc9f6bbc44ed607eb2`

No product/guard/helper source edit, build, staged file, commit or push occurred during this source-only follow-up. The earlier 26 passing copy-helper tests remain separate evidence; they do not cover the new binding repair.
