# Mac Command-Link Packaging and Static Release Checks

This source-only checkpoint preserves both owned Mac URL schemes and corrects the static release audit. Source commit: `c5a60d3a`. It does not prove OS registration or installed dispatch. Beads: `tockteam-qwzg.8.13.10.1` and `tockteam-qwzg.8.28`. The parent command-link task and full handoff remain incomplete.

## Confirmed Findings

Total confirmed findings: **3**, all fixed in source/static checks: two preexisting gaps and one release-guard defect caught during this change. No actual OS or other-platform registration defect was exercised.

1. **P2 — The Mac package omitted the existing TockTutor scheme.** `package.json` declared only the new `tockteam` scheme, while `src/main.ts` still attempted `tocktutor` registration and retained TockTutor routing. The omission also existed before the new declaration. Electron 42's local API declaration requires Mac protocols in `Info.plist`; installed electron-builder 26.15.3 combines general and Mac protocol declarations into `CFBundleURLTypes`. Without the existing scheme declaration, Main's registration call alone cannot establish packaged Mac link handling. **Fix/status:** add `tocktutor` beside `tockteam`, both with Viewer roles; retain platform-scoped Main behavior and reject Raycast takeover in source tests. The separate `identity.macProtocols` contract now checks the effective general-plus-Mac declarations, required registrations, missing/foreign/duplicate/malformed schemes and contract drift. Static checks pass; actual built plist, Launch Services registration and native dispatch remain unverified.

2. **P2 — The release checker rejected already-reviewed table dependencies.** `scripts/ueli/check-package-feasibility.mjs` retained the parser-only direct dependency set after the existing Markdown-table implementation added exact `mdast-util-gfm-table@2.0.0` and `micromark-extension-gfm-table@2.1.1` declarations. The unmodified audit exited 1, and six whole-contract tests failed on that single stale set. **Fix/status:** admit only those two already-pinned versions, preserving missing/version/unknown-package rejection. The prior reviewed table dependency/provenance evidence is `.beads/reports/2026-10-19-raycast-markdown-tables.md`. No dependency was installed, updated or removed; no lockfile, license inventory or Ueli-derived dependency closure was changed. Static audit and mutation tests pass.

3. **P2 — The initial new Mac check accepted a shared-platform scheme leak.** Independent review found that `scripts/ueli/check-package-feasibility.mjs` checked only the combined effective Mac list, and the new test incorrectly accepted putting `tockteam` in general `build.protocols`. Pinned Builder Linux code also publishes general schemes as desktop `x-scheme-handler` metadata. A future configuration could therefore widen the Mac-only scope while passing the new audit. The actual current package already keeps both schemes under `build.mac`; this was a guard defect, not a demonstrated installed Linux leak. **Fix/status:** the public regression first failed, then the checker restricted general and non-Mac scheme declarations to the existing common `tocktutor` set while retaining the exact effective Mac multiset check. Positive object/array layouts, shared-list leaks and explicit Linux/Windows overrides are covered; the source test passes.

## Verification

Before implementation, the two new Mac contract tests failed as intended: missing `identity.macProtocols` and failure to detect a missing TockTutor declaration. The strengthened selected Main ingress test independently failed on the missing package scheme. Logs:

```text
/tmp/command-link-mac-protocol-red.log
/tmp/command-link-mac-ingress-red.log
```

After the Mac fix, three selected checks passed. The full feasibility file then reproduced the independent dependency-set problem: **13 total, 7 passed, 6 failed**, all six failures carrying the same direct dependency mismatch. Additional protocol object/array combinations and missing Main registration passed; the strengthened Markdown test remained RED before the two-line checker correction. Logs:

```text
/tmp/command-link-mac-protocol-green.log
/tmp/command-link-package-audit-red.log
/tmp/command-link-package-final-cases.log
```

The first parent and independent selections passed 33/33 before the new guard finding; those results do not verify its correction. The additional meaningful RED is `/tmp/command-link-package-platform-leak-red.log`. Final parent verification after that fix passed **34/34**, zero failures/skips/cancellations:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs command-link-package-platform-leak-green \
  --test --test-concurrency=4 --test-timeout=20000 \
  tests/ueli-package-feasibility.test.ts \
  tests/user-raycast-deep-link-ingress.test.ts \
  tests/launcher-packaged.test.ts
```

Direct compiler and pure audit both exited **0**:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs command-link-package-final-types \
  node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/ueli/check-package-feasibility.mjs
```

Independent final review applied all three mandatory references (simplification, security/hardening and performance), found the third issue above, then confirmed the correction with no unresolved findings. Its fresh three-file run passed **34/34**, zero failures/skips/cancellations, in `/tmp/command-link-package-independent-final20261019.log`. Parent checked the final five reviewed file hashes against the working tree before saving the source commit and checked the independent manifest against current test bytes.

The Node `launcher-packaged.test.ts` file checks source/configuration; no packaged or installed smoke was invoked. Final root test logs/manifests are `/tmp/command-link-package-platform-leak-green*`; compiler output/recorded roots are `/tmp/command-link-package-final-types*`. Counts overlap with historical selections and are not additive. The earlier 329-file behavioral run retains its own saved-source scope; it was not rerun for these metadata/audit-only changes. No React implementation changed, so React Doctor was not repeated.

The saved-source audit `/tmp/command-link-package-source-audit.json` verifies all five reviewed hashes against commit `c5a60d3a`, both final test manifests, **365 current source pins**, **248 unchanged historical graph-input hashes**, the pinned reference hash and **37 unique requirement groups**. The graphs were not rebuilt because their inputs are unchanged. All 13 recorded test/compiler wrapper processes and process groups were stopped (`ESRCH`); no complete per-child launch journal is claimed. This finite selection created no retained application-lookup fixture roots needing the earlier broader cleanup procedure.

## Remaining Gates

No actual URL registration, native effect, app/browser/window, screenshot, root product build/stage, installed mutation or push occurred. No supported extended-display or Intercom control is exposed; this checkpoint makes no fresh display-inventory or guarded-launch claim. Actual Mac plist/OS behavior, full Desktop, installed dispatch, the real-command matrix and human acceptance remain open. The installed application is unchanged; restart Electron after a later verified build/install.
