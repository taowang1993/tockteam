# Raycast Form File Fields

## Scope

`tockteam-qwzg.8.3.10` implements the finite public `Form.FilePicker` path through the existing approved child, private field transport, selected production Main adapter and native HTML form controls. It does **not** prove actual macOS file dialogs, full Desktop composition, installed behavior, complete Forms or the expanded compatibility plan. Native verification remains separately tracked by `tockteam-qwzg.8.3.11`.

The implementation is independently written against the pinned public SDK 2.0.3 declarations, not Tinycast implementation code. It adds no dependency, theme system, generic path/IPC/process authority or agent/plugin runtime. Unrelated TockTutor/Graph source and generated outputs remain untouched; Main's inherited desktop-window-command changes are excluded from this commit.

## Behavior

- File values are dense, copied, private `string[]` values: at most 64 unique absolute paths, 4,096 UTF-8 bytes per path and 16 KiB for the complete encoded array. No filesystem contents are read to validate them.
- Defaults, controlled values, immutable callback/submission copies, reset/focus refs and typed change/focus/blur reuse the existing Form lifecycle. Accepted opt-in values restore through the existing private storage path; rejected submission does not save them.
- SDK defaults remain files **true**, directories **false**, hidden files **false**, multiple selection **true**. Explicit boolean combinations are retained, including choosing neither kind. Native option flags are finite; no renderer-provided filters, executable, path or native options are accepted.
- The renderer receives `value: null` and bounded JSON basename labels, not selected full paths as field data. Filenames are literal text, including Unicode, HTML-looking names and valid macOS backslashes.
- The renderer sends only session/revision/field/request identity plus `fileRequested`. Only the current field lease and live owning launcher may select. Abort, stale owners, malformed/oversized results and single-selection violations cannot publish late or partial values.
- The labeled **Choose Files** button retains its identity through patches. Pending selection exposes **Choosing Files…**, `aria-busy`, disabled backpressure and a retryable failure. Cancellation changes no value. Space/Enter, keyboard submission, Backspace, error descriptions, selected-name announcements and intentional focus elsewhere are preserved in the measured fixtures.
- File callbacks have field authority, not native-action authority: they cannot borrow Clipboard copy or another action's effects.

## Review

**Confirmed findings: 0.** A fresh read-only Astra reviewer applied the review skill and all three references (simplification, security/hardening and performance), reviewed the supplied exact diff against `78ff749a`, excluded unrelated Main hunks and compared the pinned SDK declarations. The reviewer did not execute tests. The parent independently ran the checks and visible verification below; the later small busy-status presentation change received a failing regression and parent review.

Unresolved verification concerns, not confirmed bugs:

- Electron 42 `showOpenDialog` has no cancellation signal. Wrapper abort rejects and prevents late value publication; it does **not** prove that a native sheet dismisses. Actual modality, focus, cancellation/timeout/close/replacement and native sheet teardown remain unverified. The current verification guard forbids native dialogs and OS input; no bypass was attempted.
- Full Main/ThemeService/Desktop/installed behavior and the real-extension final matrix remain unverified. Passing a simulated reply is not native-dialog or third-party compatibility evidence.

## Source Verification

TDD began with **“Public Form.FilePicker is missing”**, then the native-button renderer check and missing production Main binding failed before implementation. The accessible pending-status regression failed with `null !== 'true'` before its fix. Native Cache persistence correctly rejected the development Node 24.21.0 runtime; verification used the already reviewed staged runtime instead of weakening that guard:

- Node **24.20.0**, SQLite **3.53.4**.
- Executable SHA-256: `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

Final focused command: **44 passed, 0 failed, 0 skipped**.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-file-picker.test.ts tests/user-raycast-file-picker-main.test.ts tests/user-raycast-files.test.ts tests/user-raycast-form-files.test.ts tests/user-raycast-form-files-renderer.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-form-ipc.test.ts tests/user-raycast-argument-main.test.ts
```

Broader related regressions: **188 passed, 0 failed, 7 explicitly gated runtime checks skipped; exit 0**. Counts overlap and are not additive. A final test-only addition also passes, checking retained DOM focus/control identity and avoiding focus theft; it changes no captured runtime input.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-form-*.test.ts tests/user-raycast-file*.test.ts tests/user-raycast-argument-*.test.ts tests/user-raycast-search-dropdown-*.test.ts tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-runtime.test.ts tests/user-raycast-ipc.test.ts
```

`pnpm run typecheck` still exits **2** with the same **15 unrelated TockTutor/Graph diagnostics in six test files**, and no Raycast/source diagnostics. This gate is not waived. CodeGraph reports a stale index, so no current indexed-source claim is made. Shared root tests/build/staging and installed smoke remain reserved for coordinated final barriers; none ran here.

Private RED/GREEN/typecheck/review logs:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-takeover.noindex-Ionb21
```

## Owned Visible Verification

The reusable argument/Main/preload/IPC/theme/capture helper was extended and reused by `scripts/user-raycast-file-picker-proof.mjs`. The scene runs an actual first-party public SDK command and child, selected production Main state/open/mutate/chooseFiles functions, native result validation, production preload/IPC/guard, Manager and inert renderer. Native dialog replies are controlled simulations. The theme fixture uses the existing launcher projection, canonical skin catalog and all six pinned DSH `0.1.2-rc.1` sheets—not another theme loader or full product ThemeService composition.

Final private run:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-file-field-final.noindex-bnwQaM
```

Owned ID **c3e796d0-6161-4ed0-ad2b-d4f662be70a3**, root **60558**, non-main display **106**. The native birth/parent/group status used runner revision `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`; window placement preceded showing and remained unfocused. Playwright used only the returned owned loopback CDP endpoint. HOME was preserved and mock Keychain was required. No OS input or native dialog opened.

- All **eight** built-in/skin light/dark variants pass required/error/retry/busy/reset/typed submission, Space/Enter/Meta+Enter, Backspace and **320-CSS-pixel** field containment. App appearance deliberately opposes system appearance and the unrelated root dark class; reduced motion is enabled.
- Minimum measured ordinary text contrast is **4.83:1** and focus contrast **11.74:1**. Font inheritance, visible focus and exact semantic foreground were checked. Selected values survive fresh-child accepted persistence without another selection request; callback/submission array mutations do not change private values.
- **Ten** allowlisted PNGs are **3024 × 1898**, from a verified **1512 × 949 CSS / 2×** viewport. Geometry is CDP-emulated, not native-window geometry. Built-in dark has explicit dark color scheme and no skin on either document or body; other themes are separately labeled. Route, mode, fonts, renderer Node absence, errors and computed state are recorded.
- **Nine** actual first-party command processes, **ten** simulated selections, **zero** actual native dialogs/effects, runtime/page errors or unexpected requests.
- Manager closed before CDP detachment. `extended_display.stop` records **15** stopped processes with **`remaining: []`**. All nine extension groups reconcile to that record; independent PID and process-group checks returned ESRCH. Saved selected status/STOP data are labeled faithful parent transcriptions, not raw persisted ToolResults.
- **304** source-readonly pins matched after STOP. The original unpublished proof remains unchanged; the derived final proof adds cleanup/publication evidence. A later test-only assertion does not change runtime/bundle inputs. Publication used exclusive paths and linked `proof.json` last. No baseline or historical proof was overwritten.

Three earlier disposable attempts stopped fully (roots **59999**, **60148**, **60283**; respectively 4/5/5 recorded processes and none remaining). They exposed harness label/PNG-helper/error-copy mismatches, not product defects. Their captures were not published as final evidence.

Published screenshots and proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-file-picker
```

## Full-Plan Gates Remain Open

Actual native file dialogs, remaining Forms/collections/Detail/actions/images/preferences/feedback/dispatch/menus/SDK behavior, real-command matrix, root typecheck/tests/build/stage, final installed proof and human acceptance remain required. Linear cleanup is still unresolved. No selected third-party execution, real account, provider sign-in, Keychain/clipboard change, Raycast URL takeover, push or full-compatibility claim follows from this slice. Restart Electron after the coordinated final build; this isolated preview did not update the live app.
