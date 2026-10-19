# Form Draft Scope Reconciliation

This audit resolves the `draftValues` scope note; it does not implement unfinished-form restoration or complete the compatibility plan. Beads: `tockteam-qwzg.8.13.11`. Source checkpoint: `d70ed5315f5b9f9d9ce7def325e14aaa7375e215`.

Total confirmed product findings: **0**. This is a requirement interpretation check, not a product bug fix. No product source, runtime behavior, storage or installed application changes follow from it.

## Agreed Baseline

The expanded owner-approved plan selects Tinycast's **documented macOS compatibility** at `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`; `docs/features/extensions.md` takes precedence over the older website. The SDK version pin identifies the API reference, not a promise to implement every Raycast feature. See `.beads/plans/2026-09-29-user-installable-raycast-compatibility.md:82`.

The plan's “draft/focus preservation” refers to live field editing: its basic-field checkpoint explicitly names native drafts, caret and focus preservation during asynchronous updates. The ledger's `forms-basic` row retains this behavior. Accepted-submit `storeValue` restoration is separately tracked as partial in `forms-remembered`; neither is evidence for saving unfinished forms on command exit. Tinycast's own documented `storeValue` discussion concerns List/Grid search-bar dropdowns, not Form fields.

The pinned reference documents React-owned Form edits, defaults, controlled values, reset, focus and keyboard behavior (`docs/features/extensions.md`, lines 299–315). Its launch documentation names arguments, fallback text, launch type and JSON launch context (lines 563–578 and 742–746). It does not document `Form.enableDrafts` or `LaunchProps.draftValues`.

Original source corroborates that reading without importing its implementation: `Tinycast/Features/Extensions/Model/ExtensionBootConfig.swift:96` constructs those four launch properties; `Scripts/raycast-runtime/src/index.js:126` passes them to the entry point; `Scripts/raycast-runtime/src/api/components.js:234` keeps mounted Form fields in React state. A literal census of **133 tracked original source/document files** under `docs`, `Scripts/raycast-runtime/src` and `Tinycast/Features/Extensions` found no `draftValues` or `enableDrafts`. Every checked working file equaled its pinned Git bytes. This census is supporting evidence; the approved documented contract remains decisive.

## Distinct Raycast Feature

Raycast's current official [Form draft documentation](https://developers.raycast.com/api-reference/user-interface/form#drafts) describes opt-in preservation of unfinished input after exiting a command, restored through `LaunchProps.draftValues`. It excludes passwords and nested navigation forms and describes when submission or returning to root drops or avoids saving the draft. Its [lifecycle reference](https://developers.raycast.com/information/lifecycle#launchprops) describes draft values as inputs from a saved draft. These unversioned pages were read on October 19, 2026; they do not establish SDK 2.0.3 runtime behavior or widen the approved Tinycast baseline.

TockTeam does **not** implement that across-launch unfinished-form feature. It is not a public deep-link parameter and must not be invented as one. This audit records it as unsupported and outside the pinned documented target, rather than declaring it implemented or requesting a new compatibility exception. Existing live editing preservation and accepted-submit restoration remain separate requirements with their existing verification limitations.

## Verification and Limits

Independent read-only review confirmed the scope conclusion and decisive reference hashes using all three required review references: simplification, security/hardening and performance. The historical `draft` ledger member is retained with an explicit scope clarification; no broader implementation status is upgraded.

The read-only audit command exited **0**:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-draft-scope-audit-20261019.mjs
```

The receipt is `/tmp/tockteam-draft-scope-audit-20261019.json`. It records exact SHA-256 hashes for the five decisive reference files, the pinned revision, the 133-file census, and **365/365 matching current ledger source pins with 37 unique requirement groups**. No product tests were added or rerun for this documentation-only interpretation change; earlier behavioral results keep their original source scope.

Actual guarded Desktop/native/URL registration/installed/real-command/human checks and maximum-roster responsiveness remain open. The arguments/context and command-dispatch requirements remain partial. The Goal and complete requirement audit remain incomplete. No app, browser, native dialog, account, third-party command, root product build/stage, installed mutation or push was performed.
