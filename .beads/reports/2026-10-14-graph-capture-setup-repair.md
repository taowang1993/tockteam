# Graph Capture Setup Repair

## Result and Scope

The user approved investigation and then explicitly approved editing the shared safety launcher, preserving existing changes and keeping Electron closed. **The settings-delivery and fingerprint-calculation fixes are implemented and source-tested.** Runtime activation and the protected Node/library startup check remain pending. No new native job, Electron, browser, capture, publication, reload, or old-owner operation was performed.

The previous failed attempt and all C/21 packets, receipts, consumed clocks, and data roots remain frozen. The earlier timing/blocker report remains historical; this report updates the subsequently resolved digest uncertainty without rewriting that evidence. Existing unrelated repository/global edits, G2, the handoff, Gallery, settings, credentials, and Git index were not replaced. Nothing was staged, committed, or pushed.

## Confirmed Findings

**Total confirmed setup findings: 2, both addressed in source. Native verification remains separate.** The library-access observation below is not counted as a confirmed runtime bug or established cause.

1. **High — Launch permissions were manually transcribed instead of submitted exactly as approved.** The original call changed library versions and omitted a reviewed library. Impact: approved settings no longer described the actual preparation. Affected path: shared `extensions/extended-display/index.ts` guarded-job admission and the earlier native invocation. **Source fix:** the public tool now accepts sealed preparation through exactly `action`, `packetPath`, `packetSha256`, and `expectedCommandDigest`; `job-tool.cjs` reads the approved file directly. Any sealed-field presence prohibits inline overrides and non-prepare controls. Canonical, owned private-parent/singleton-leaf identity checks, no-follow held-FD reading, 1 MiB bound, strict UTF-8/JSON, original strict request grammar, independently approved file hash, and command fingerprint all run before broker creation. The local broker checks the command fingerprint again before driver dispatch. The original budgets, native ownership checks and appended GUI denials remain unchanged. **Verification:** altered-library-policy, updated-hash-but-unapproved-command, file/parent tampering, alias/hardlink, invalid/oversized content, cancellation, mixed-field, and native-creation sentinel tests passed. Legacy inline/control compatibility remains available globally; future Graph preparation must use sealed mode.

2. **Medium — The approval calculator hashed a different object from the actual controller.** It dropped `kind` and `target` from `plan`, although the actual controller hashes the complete plan plus target, revisions and owner Node executable. Impact: even the approved request would not match the predicted fingerprint. Affected paths: earlier Parent preparation calculation and shared `extensions/extended-display/jobs.cjs`. **Source fix:** extracted the controller's existing algorithm into exported `commandDigest(plan, plan.target)` and reused it in the public admission and broker pre-dispatch check. The algorithm itself, including the complete plan, is unchanged. **Verification:** the shared calculation matches the actual controller response at the simulated-OS public broker seam; dropping the fields differs; a wrong approval creates no driver. Offline replay using the original loaded revisions reproduced the saved call's returned `a8e4b0a3…` exactly. Its original approved packet's correct digest is `36c296f85280291c3e87e333838c7bc8876832b4262863ff78a1a0f9aaaf228c`, not the old `da18f77c…`. These are historical-context results, not fingerprints to reuse with changed/new runtime source.

## Library Access Investigation

Current metadata showed this chain:

```text
Declared libuv Name
/opt/homebrew/opt/libuv/lib/libuv.1.dylib
    -> physical directory spelling
/opt/homebrew/Cellar/libuv/1.53.0/lib/libuv.1.dylib
    -> final content file
/opt/homebrew/Cellar/libuv/1.53.0/lib/libuv.1.0.0.dylib
```

The middle physical-parent alias is missing from the frozen approved literal-read list. Both old policies included the declared and final names; the actual library-denial causal relationship is **still unverified**.

Added metadata-only `inspectCaptureReadAliases()` to the existing `scripts/tocktutor-capture-artifact.mjs`. It records every exact intermediate name, bounded to 40 aliases, 4096 input characters and one original five-second deadline including final identity verification. It rejects changed aliases, loops, directories and non-singleton runtime leaves. It does not read runtime contents, modify a library, apply a policy, or grant recursive access. Future policy preparation can use its independently reviewed exact literal names instead of guessing an alias chain. No existing or frozen policy was changed.

Private metadata receipt, SHA-256 `d8f7c53316f83419962de0bc695aa64e8a790b74d931752b4ed599a51c861d87`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-launch-setup-repair.noindex-ebGFPB/alias-diagnosis.json
```

## Verification

Real source check commands, no native job or app:

```bash
node --test --test-isolation=none \
  /Users/taowang/.agents/extensions/extended-display/{guard,obsidian,subprocess,runner,system,system-lifetime,system-jobs,job-bootstrap,job-tool,hooks}.test.cjs
```

**120/120 passed, zero skipped.** Controller/OS creation, observation, signals and execve were simulated. Protocol tests use disposable test-owned Unix fixtures, not requests against a live Pi owner or the failed attempt; teardown closes them. SDK/hook registration was tested against the installed Pi 1.2 SDK without activating a live session's tool or starting a native job.

```bash
node --test tests/tocktutor-graph-capture-handoff.test.ts \
  tests/tocktutor-capture-artifact.test.ts \
  tests/tocktutor-graph-queries-proof.test.ts
```

**54 passed, zero failed, 1 skipped** (55 selected). The unchanged real pinned-Playwright CDP-failure test requires an explicitly supplied locator; it was not run in this phase. The 17 capture-artifact cases passed, including all four new metadata-alias cases. No browser connection or screenshot was attempted.

Actual RED/GREEN:

- Shared calculator: focused `--test-name-pattern='shared approval calculation' system-jobs.test.cjs` failed once for the missing shared implementation, then passed.
- Public sealed preparation and altered-policy rejection: `job-tool.test.cjs` failed both cases against the prior inline-only handler, then passed. An initial missing-new-module setup failure is not counted as behavior RED; the two behavioral failures were run against the actual prior handler before adding sealed admission.
- Broker pre-dispatch gate: focused `--test-name-pattern='sealed command approval' system-jobs.test.cjs` failed for missing rejection, then passed with no simulated driver created for mismatch.
- Alias closure: focused `--test-name-pattern='library read admission' tests/tocktutor-capture-artifact.test.ts` failed for the missing utility, then passed. The subsequent mutation fixture was refined to keep its replacement target valid, so it proves changed identity rather than incidental ENOENT.

Syntax and scoped whitespace checks passed. No dependencies were added. All three review perspectives—simplification, security/hardening and bounded performance—were applied by Parent and the source-only reviewer `.10`. Reviewer confirmed **zero remaining material source findings**, read the implementation/tests but ran no commands and supplied no native acceptance.

## Remaining Work

- Editing source does not update already-running guard owners. Use a new or separately approved normally reloaded guard for a **new, reviewed, bounded headless startup diagnostic**; never retry/reset C/21 or stop/reload the user-owned PID 48389 implicitly.
- That diagnostic should verify exact admitted raw/compiled fingerprints and the precise libuv alias access under deny-by-default restrictions, then stop and verify the full owned tree. No Electron is needed for this check.
- Native activation, ABI/startup, actual library permission behavior, native ownership/cleanup, the four Graph captures and user visual acceptance remain unverified.
- Another capture attempt requires its own approval, new identities, fresh packet/pins and original clocks. Do not weaken G2, use raw Electron, attach to a user app, broaden permissions, or reuse old cleanup evidence.

`tockteam-nq5v.22` remains open for the outstanding runtime setup check; Desktop verification `.5` and the Graph epic remain unfinished.
