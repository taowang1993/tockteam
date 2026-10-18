# Raycast Detail Website Link Checkpoint

## Scope and Result

`tockteam-qwzg.8.8.8` remains open. This checkpoint adds the HTTP(S)-only subset of `Detail.Metadata.Link` / `List.Item.Detail.Metadata.Link`, selected-extension `open()`, and the basic `Action.OpenInBrowser` / legacy browser-action dispatch. It does **not** complete the Tinycast `6fc6aa1` / `@raycast/api` 2.0.3 compatibility target or the active Goal.

Addresses stay in private callbacks and a finite Host request, not a renderer navigation attribute. The Host validates absolute HTTP(S) targets, credentials, separators, control characters and a 4,096-byte/canonical-address limit. Other applications, files and custom URL schemes remain unsupported. A current owned action admits one native request; success waits for the adapter. Failed, unavailable, timed-out, queued-retired and late acknowledgements are covered with fake adapters. No actual website, browser effect, clipboard, account, Keychain or third-party command was used.

The renderer uses a native HTML button with literal text, keyboard focus, pending-state protection and failure recovery. The owned isolated preview exercised Tab, Enter, Space, content-only focus preservation, selected-row controls, retired clicks and horizontal narrow wrapping. This is **component evidence only**: bridge/outcomes are simulated, and final app/installed/native behavior, complete SDK variants and human acceptance remain unresolved.

## Verification

- Initial public API checks: 0/3 before implementation; initial renderer checks: 0/3; shared URL-boundary check: 0/1. Final new API/Host checks: 11/11, renderer checks: 3/3, URL/extracted production-adapter checks: 2/2.
- Final focused regressions: **246/246**, no skips. Scoped TypeScript no-emit: **243 actual files, zero diagnostics**. This excludes a full `main.ts`/Root build; the actual `openWebURL` initializer was extracted and executed against controlled adapters, not a running Desktop Host.
- Actual browser renderer bundle: no aliases, React, Node or external imports, and no shared build output. Two new proof-fixture checks passed, with a separate proof-test no-emit check.
- Source-return receipt: `/tmp/tockteam-detail-web-link-20261008.noindex-AcZh86/source-return.json`. Exact commands:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-detail-web-link-20261008.noindex-AcZh86/run.mjs regression-final
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-detail-web-link-20261008.noindex-AcZh86/run.mjs typecheck-final
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-detail-web-link-preview-20261008.noindex-CqfhEm/run.mjs test-final
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-detail-web-link-preview-20261008.noindex-CqfhEm/run.mjs capture
```

Each recorded runner removes compile-cache/override variables and records its complete child command. Original red and failed attempts are retained, not replaced.

## Preview and Custody

The capture used owned `extended_display` run `8704c9fe-ea70-4e48-aac3-deb39ccf2a07`, root PID 46643, on current non-main display **51**. It was visible and unfocused at native bounds `1512,96,1366,994`. The canonical **1512 × 949 CSS / 3024 × 1898 device-pixel** capture is explicitly **emulated**, not evidence of native window fit. Dark scheme was explicit; root/body skins were absent. Runtime errors and unexpected requests were empty. The fixture was disposed and the full recorded app tree stopped. Narrow proof establishes horizontal fit, not that the below-fold control is visible without scrolling. Fixture typography is not final product typography.

Six existing source paths and three new tests were changed in the source phase. A byte-for-byte Main inverse proved that only its existing contract import and new manager callback changed; unrelated import/IPC hunks and the copy guard were preserved. The separate proof phase adds only its new reusable script/test and this allowlisted report family. CommonMark, Tag5, Grid, Graph, Gallery and prior evidence stay frozen. `HEAD` remains `41bee1024197498ee72003fc43717959c2c72b22`; the index stays empty. No Root product build, installation, Git mutation or issue closure occurred. Resource/ownership checks establish admissibility, **not compatibility acceptance**.

## Review and Disclosed Failures

**Confirmed review findings: 0.** No independent review is claimed.

An early API-green attempt mistakenly reused an earlier identical-handle outcome in the new test helper; it was corrected to wait from the current invocation boundary. Initial source/proof no-emit attempts caught test-helper optional-property / missing JavaScript declaration issues and were corrected. The first guarded launch rejected top-level `await` in the disposable entry (`ERR_REQUIRE_ASYNC_MODULE`); that owned process stopped before the same-protocol entry-only retry. These are verification setup failures, not product findings or acceptance evidence.

## Remaining Compatibility Requirements

Detail tables, active Markdown links/images, metadata icon/color parity and broader image behavior remain open. Browser convenience variants/callback contracts beyond the tested basic dispatch, app/file effects, remaining Forms, actions/shortcuts, preferences/environment/arguments, menus/refresh, install/helper behavior, provider-approved PKCE, real-command matrix, full-Root and installed verification remain open under the expanded plan. No full-scope completion follows from this checkpoint. Restart Electron after the final app refresh, not to treat this source-only preview as an installed update.
