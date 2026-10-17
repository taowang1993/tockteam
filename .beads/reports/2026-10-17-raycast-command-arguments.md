# Raycast Command Arguments

## Scope

`tockteam-qwzg.8.11` adds text, password and dropdown argument entry to the existing installed-command management screen. This is not ordinary root-search inline argument entry, fallback search prefill, `launchCommand`, general menus, installed acceptance or completion of the expanded compatibility plan.

The owner explicitly authorized this session to take over the previous Raycast session's unfinished changes while preserving unrelated work. The inherited implementation passed 17 focused tests before changes. A private takeover snapshot records 2,984 existing file hashes and 367 Raycast input backups; no prior file was reset or restored. Only six existing source/test/proof files changed during the review fixes below. TockTutor/Graph and shared generated outputs remained unchanged.

## Behavior

- Inert input declarations come only from the approved current install bytes. Staging or changing the original source cannot substitute new declarations.
- Required values block launch and focus the offending field. Exact whitespace/Unicode, aliased dropdown values and empty optional strings survive the existing preload/Host/Manager/child boundary.
- Requests bind the reviewed digest and owning launcher window. Renderer input grants no launch context, background, path, callback or generic IPC authority.
- Busy states prevent duplicate launches without replacing draft controls. Failure keeps editable drafts and does not erase an existing command view. A changed install retires the old drafts instead of borrowing them.
- Passwords are ephemeral: accepted launch, disablement, closing and disposal clear them. They are not saved by the input UI. Error text does not echo input values or raw IPC diagnostics.
- Native editing, caret-boundary movement, Tab, IME composition and browser zoom remain owned by the fields; a running command's filter cannot steal argument shortcuts.

## Review Findings

**Confirmed findings: 2; both fixed and verified.** A fresh read-only Astra reviewer and the parent applied all three review references: simplification, security/hardening and performance. No unresolved confirmed finding remains within this finite slice.

1. **[P2] An oversized implicit dropdown label could invalidate the management response.** `src/user-raycast-contract.ts` accepted a long option value as its fallback title, then rejected its own canonical output under the 512-byte title bound. The state request could fail instead of presenting an unavailable command. The resolved title now receives the same UTF-8 bound as an explicit title. Canonical round-trip, 512/513-byte and Unicode boundaries, explicit short labels for long values, and extracted production Main unavailable-state regressions protect the fix. Status: fixed; new contract and Main regressions failed before implementation and pass afterward.
2. **[P2] An active command filter could capture an argument shortcut.** `src/user-raycast-renderer.ts` handled Control-P/Command-P before checking the pre-launch argument region. The argument exclusion now precedes every running-command shortcut. The regression proves both modifiers stay native in arguments while the active command retains its own filter shortcut. Status: fixed; the new DOM regression failed before implementation; final source and fresh owned Electron checks pass.

The initial reviewer did not execute tests. The parent independently reproduced all three new regression failures (13 passed / 3 failed), fixed the two production defects and ran the final checks below.

## Fresh Source Verification

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-argument-contract.test.ts tests/user-raycast-argument-install.test.ts tests/user-raycast-argument-ipc.test.ts tests/user-raycast-argument-main.test.ts tests/user-raycast-argument-renderer.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-common-shortcuts.test.ts tests/user-raycast-launch-input.test.ts tests/user-raycast-launch-context.test.ts
```

Final result: **69 passed, 0 failed, 0 skipped; exit 0**. These are selected source/DOM/boundary checks, not a full-repository count.

`pnpm run typecheck` freshly exits **2**, retaining **15 unrelated TockTutor/Graph diagnostics in six test files** and no Raycast/launcher/source diagnostics. This gate is not waived. No shared product build, staging, installed smoke or user-app restart was performed in this slice.

Private source RED/GREEN/typecheck evidence:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-takeover.noindex-Ionb21
```

## Fresh Rendered Verification

The reusable `scripts/user-raycast-argument-proof.mjs` was inspected and reused, not copied into an ad hoc temporary harness. It composes the actual first-party command, selected unchanged production Main state/open/mutate functions, production preload/IPC/guard, Manager/child and inert renderer in an isolated Electron scene. The theme fixture reuses the actual launcher projection, canonical skin catalog and all six pinned DSH theme sheets (`0.1.2-rc.1`). This does not substitute for the complete Desktop/ThemeService/Main composition.

Final owned run:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-arguments-final.noindex-NONvYl
```

Fresh original work/capture clocks were recorded before preparation; the app deadline was **2026-10-17T09:54:30.775Z**, not extended. Owned ID **05f7b39a-13dd-4532-a8a7-bff25f273651**, root **54457**, display **106**. Native status verified its birth/parent/group and runner revision `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`. The window was placed on the non-main display before showing, without focus. Playwright attached only to the returned owned endpoint; no OS input, native dialog or foreground fallback was used.

- All **eight** built-in/skin light/dark variants pass exact input delivery, required/failure/retry/busy behavior, password clearing, caret/Tab/IME, active-filter shortcut isolation, disable/re-enable, Escape and 320-CSS-pixel containment.
- App appearance is explicitly opposite the system appearance in every palette check; reduced motion is enabled. Text/hint/error contrast is at least 4.5:1 and focused controls meet 3:1.
- Ten allowlisted screenshots are **3024 × 1898 device pixels**, from **1512 × 949 CSS pixels at 2×**. Geometry is explicitly CDP-emulated, not a claim that the native window has that size. Built-in dark is unskinned; light and named-skin captures are separately labeled.
- **Nine** Host launch attempts include one deliberately refused launch and **eight** actual first-party extension processes. There are **zero native-effect calls**, page/runtime errors or unexpected requests. The password is a declared fake fixture, not a credential.
- The Manager closed before detachment. Supported `extended_display.stop` records **14 stopped processes**, including all eight extension child roots, with **`remaining: []`**. Saved status/STOP data are explicitly labeled faithful parent transcriptions, not raw persisted ToolResults.

The earlier run, root 49097 / ID eb3c90c1-997e-4a71-a9dc-1211ff8ab599, also stopped completely (13 recorded / none remaining) but predates the review fixes and active-filter regression. Its captures were not published or reused as final evidence. An initial installed-Playwright path lookup failed before attaching; resolving the current physical CLI manifest fixed setup without installing anything or changing the launch protocol.

Published screenshots and source/cleanup proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-command-arguments
```

## Remaining Full-Plan Gates

Ordinary root-search argument entry, fallback prefill/drafts/command dispatch, remaining Forms/SDK/native/images/menus/provider behavior, the full pinned real-extension matrix, whole-project checks/build/stage, one final installed proof and human acceptance remain open. The Linear cleanup warning is not hidden or resolved by this work. No third-party extension/account/Keychain/clipboard operation, Raycast URL-handler takeover, push or full-compatibility claim occurred. Restart Electron only after the coordinated product build is ready; this isolated fixture did not update the running product.
