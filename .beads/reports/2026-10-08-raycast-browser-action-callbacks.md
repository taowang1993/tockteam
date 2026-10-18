# Raycast Browser Action Callback Checkpoint

**Status:** Source and fake-adapter checkpoint only. Full Raycast/Tinycast compatibility, actual browser effects, Desktop, installed-runtime and human acceptance remain open. Issue: `tockteam-qwzg.8.8.9` (not closed).

Website actions now notify the extension after an acknowledged opening, letting it update its view or history. A failure, timeout or closed owner does not notify success. Callback failure is reported as an action failure; it does not undo or repeat an already completed browser effect.

## Change and Contract

- The sealed public `@raycast/api` 2.0.3 declaration, SHA-256 `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`, declares `OpenInBrowserProps.onOpen(url)` at lines 7771–7796. This is declaration evidence, not execution of Raycast's implementation.
- Exactly one line in `src/trusted-raycast-compat-api.ts` changed: `Action.OpenInBrowser` reuses `afterSucceededEffect`. The callback receives the original URL, while the selected Host route still receives the validated, normalized HTTP(S) URL. The existing bundled Google Translate route and legacy alias remain shared.
- Four public tests were appended to `tests/user-raycast-detail-link.test.ts`. Its original eleven tests, imports and fixture helper remain byte-identical. No Main, renderer, dependency, live profile or installed-app change occurred in this slice.

## Verification

1. Genuine RED: twelve selected-file tests, eleven pass and one callback-count failure after a positive Host acknowledgement. The earlier syntax-setup exit is explicitly excluded from RED.
2. Targeted GREEN: the new acknowledgement/original-URL/current-and-legacy callback test passes.
3. Final focused regression: **255/255 pass, zero failures or skips**. It includes all fifteen link/API tests and checks callback ordering, Host rejection, unavailable/invalid targets, synchronous and asynchronous callback failure, owner closure, timeout, and the bundled fake provider route. Existing aliases, Grid, navigation, Detail, Markdown, forms and proof-fixture checks also ran.
4. Final focused TypeScript no-emit check: **243 actual files, zero diagnostics**.
5. Source audit: exactly one API line plus four appended tests; **3,232 protected tuples unchanged**, both writer tuples unchanged since final checks, `HEAD` still `41bee1024197498ee72003fc43717959c2c72b22`, empty index. The 396-row source status remained unchanged before this separately scoped two-file report publication.
6. Actual return at **2026-10-08T13:38:42.128Z**: **266 explicitly recorded owned PIDs and 215 groups absent**, including the finalizer; temporary fixture directories empty. Unlaunched parent 94104 is outside owned custody. Passive process inventory returned EPERM; no retry, signal, adoption or unknown-descendant/global-containment claim was made.

Executed final commands (private, single-run receipt harness):

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-browser-action-callback-20261008.noindex-8LcWI2/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-browser-action-callback-20261008.noindex-8LcWI2/run.mjs typecheck-last
```

The report's sibling `2026-10-08-raycast-browser-action-callbacks/proof.json` retains source, actual-return and final command receipts. Original private receipts and raw tool failures remain separate historical evidence.

## Confirmed Findings

**Total: five confirmed findings — one product defect and four temporary verification defects. All five are fixed within their stated source/evidence scope; none establishes full-app acceptance.** Ranked by severity:

1. **P2 / Medium — Browser Success Callback Was Omitted.** Impact: an extension could not update its view/history through `onOpen`. Affected path: `src/trusted-raycast-compat-api.ts`, `Action.OpenInBrowser`. Fixed using the existing success-effect helper; genuine RED and final public/fake tests verify the fix. Actual browser behavior remains unverified.
2. **Medium — A Failed Post-Check Was Followed by Premature Status Notes.** Impact: initial Beads notes claimed an actual-return receipt before it existed. Affected path: `.beads` issue `tockteam-qwzg.8.8.9`, inline post-check/status command. A semicolon allowed the note update after failure. Corrected notes explicitly supersede the premature assertion; the corrected command uses `&&`, and the actual return is now verified. No issue was closed.
3. **Low — New Fixture Had an Unclosed Arrow Body.** Impact: the child exited during setup, before the callback scenario. Affected path: `tests/user-raycast-detail-link.test.ts`, new callback fixture. Fixed only in the appended fixture; syntax check and genuine behavioral RED/GREEN followed. The failed setup is not product evidence.
4. **Low — Cleanup Included an Unlaunched Ancestor.** Impact: the first temporary finalizer incorrectly required external parent 94104 to stop and issued no return artifact. Affected path: `/tmp/tockteam-browser-action-callback-20261008.noindex-8LcWI2/finalize-source.mjs`. Fixed by distinguishing explicitly launched actors from outside ancestry; recorded owned PID/group checks pass. No signal was sent to the ancestor; full process inventory remains unavailable.
5. **Low — Post-Check Compared Absolute Pins with Relative Writer Names.** Impact: the check misclassified the owned 53-byte API change as protected drift. Affected path: the private inline post-check, replaced by `/tmp/tockteam-browser-action-callback-20261008.noindex-8LcWI2/verify-source-return.mjs`. Normalized paths now verify all 3,232 protected tuples and both current writer tuples. This was not an external source change.

All three review references were applied: simplification, security/hardening and performance. The implementation reuses one existing helper and adds no dependencies, authority, queues, storage or renderer navigation. Callback code remains trusted extension code, not sandboxed code. CodeGraph reported a stale index; it was not synchronized or used as current-source proof.

## Remaining and Evidence Boundaries

- These are first-party public fixtures with fake browser providers. No actual browser, GUI, account, clipboard, Keychain or third-party extension execution occurred. No product build, stage, install, Gallery, Git/index/save/push or issue/Goal closure occurred.
- The earlier published website-link component preview remains frozen. Its `remaining[1]` is historical SOURCE 12:27 status; CAPTURE 12:52 supersedes only simulated component keyboard/visual/horizontal-fit pending. This slice did not make a new screenshot or claim that preview verifies callbacks, native fit, fonts or the installed app.
- Broader SDK variants, full-app/installed/native checks, remaining coverage-ledger groups, Graph/full-Root evidence and human acceptance remain unresolved. Existing approvals, limits and protected artifacts were not widened.
- Restart Electron after an authorized app refresh; source checks alone have not updated the installed app.
