# Raycast Detail CommonMark Checkpoint

## Result

The approved existing library, `mdast-util-from-markdown@2.0.3`, is now a pinned app dependency and Root lockfile importer entry. Detail renders bounded CommonMark as native, passive DOM text: headings, paragraphs, emphasis, code, quotes, lists, line breaks, and rules. Raw HTML remains literal; links and images remain inactive with explicit unavailable notices. This is not full Markdown/media, SDK, Store, native-effect, packaged, installed, or human acceptance.

The wider Raycast compatibility goal remains open. Tasks `tockteam-qwzg.8.8.6` and `.8.8.7` are not closed. No Git/index mutation, Root product build, installation, Gallery change, or old evidence replacement occurred.

## Confirmed Findings

Total confirmed findings: **2**, both fixed within this checkpoint.

1. **Medium — A parser-limit failure could discard the Detail pane.** Impact: introducing the bounded parser without a local failure boundary hid otherwise valid metadata instead of explaining the unavailable text. Affected path: `src/user-raycast-renderer.ts`. **Fixed and verified:** the exact injected-structure public renderer assertion failed first, then passed with a native alert, preserved metadata, and recovery on the next valid patch. The owned browser repeated failure/recovery and retained metadata without runtime errors.
2. **Medium — Markdown headings were not semantic or visibly formatted.** Impact: extension Detail content declared as Markdown was displayed as a flat string. Affected paths: `src/user-raycast-renderer.ts` and new `src/user-raycast-detail-markdown.ts`. **Fixed and verified:** an existing public Detail heading assertion failed before integration and passed afterward. Eleven focused parser/DOM checks and the current browser component verify formatting and literal treatment of hostile text. External navigation, media, and raw HTML execution remain deliberately unsupported, not silently enabled.

## Source and Dependency Boundaries

- Fresh Root admission independently matched all 2,749 existing tuples. The source window was 10:24:26–11:09:26 UTC, with closure by 11:14:26; authoring/compile resources actually returned at 11:07:20, not by inferred expiry.
- Five changed paths: `package.json`, `pnpm-lock.yaml`, `THIRD_PARTY_NOTICES.md`, `src/user-raycast-renderer.ts`, and `tests/user-raycast-detail-renderer.test.ts`.
- Four new paths: `src/user-raycast-detail-markdown.ts`, `tests/user-raycast-detail-markdown.test.ts`, `scripts/user-raycast-detail-markdown-proof.mjs`, and `tests/user-raycast-detail-markdown-proof.test.ts`.
- The approved app manifest addition is one exact pin; the importer addition is three lines. Inverse-transform SHA checks restore each original byte string. The parser/snapshot package entries were already locked and were not updated.
- One previously absent direct `node_modules` link points to the existing canonical cached package. There was no dependency installer, lifecycle execution, tarball acquisition, unrelated package update, or other relink.
- The cached parser closure is 34 packages and 475 pinned files. Their five-field tuples remain unchanged. MIT licenses were inspected; the notice retains the nine distinct copyright lines and shared MIT grant. No Tinycast/AGPL implementation was imported.
- The renderer inverse-transform proves all inherited Grid, Tag, image, and surrounding behavior is unchanged. The historical Tag5 helper/tests/report/PNG/proof and Graph/u2kf/Gallery/CodeGraph evidence remain frozen.
- Final source census: 2,753 tuples, with only the nine declared source paths changed or added. `HEAD` remains `41bee1024197498ee72003fc43717959c2c72b22`; index is empty. Source actors: 368 recorded PID/group probes returned absent; both later finalizers were also checked absent. This is recorded-actor evidence, not exhaustive proof about unknowable descendants.

## Fail-First and Focused Verification

Exact preserved verification commands use the pinned staged Node and bounded recorded-worker runner:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE -u ESBUILD_BINARY_PATH NODE_DISABLE_COMPILE_CACHE=1 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  /tmp/tockteam-detail-markdown-integrate-20261008.noindex-xxgrl2/run.mjs regression-final

env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE -u ESBUILD_BINARY_PATH NODE_DISABLE_COMPILE_CACHE=1 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  /tmp/tockteam-detail-markdown-integrate-20261008.noindex-xxgrl2/run.mjs typecheck-final
```

- Heading and structure-alert checks: each **1 red → 1 green**; the parser/DOM suite **11/11**; preparation contract **1 red → 1 green**, with compiled-fixture DOM semantics/failure/recovery added afterward.
- Final focused regression: **204/204**, zero failed, skipped, cancelled, or TODO. Includes current Detail/API/limits, Grid/images/SVG, aliases, navigation, Form/date behavior, the new Markdown proof, and unchanged Tag preparation proof.
- Strict no-emit check: eight roots, **235 files / 7,210,937 bytes**, zero diagnostics. Not a repository-wide typecheck.
- Actual Root renderer browser bundle: `write:false`, actual declared dependency, no aliases, React, Node imports, external imports, or shared emitted output. Not a product build.
- pnpm `11.21.0` frozen lockfile-only validation: **1,204 locked entries pass normal supply-chain policy**. Initial offline checks failed because the v11 full metadata mirror was missing; those failures are retained. Exact public package metadata independently matches the existing lock integrity and MIT license with no install lifecycle. The successful bounded normal check fetched public registry metadata without bypassing policy, installing modules, or changing the source bytes:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  /Users/taowang/projects/tockteam/node_modules/pnpm/bin/pnpm.cjs \
  install --lockfile-only --frozen-lockfile --ignore-scripts --filter @tockteam/desktop
```

All three required review references were applied; no additional material finding was confirmed. No React component was changed or bundled, so no unrelated global React Doctor update was performed.

## Owned Component Screenshot

The new reusable script imports the existing frozen `prepareGridPreview`/`openGridPreview`, theme builder, Playwright-binding and geometry/PNG validators. It does not duplicate a GUI launcher or change the Tag helper. Preparation discovers CSS in both the current renderer and new Markdown helper.

The separately declared capture window started at 11:09:18 UTC, ending 11:24:18 with closure by 11:29:18. Root sources, staged theme, and packages were read-only throughout; all **3,222 unique protected tuples** matched. Peer acknowledgments established resource availability only, not launch, publication, or acceptance authority.

- Owned extended-display tool run `0db73fe1-dc07-4bcf-9d67-2ff79fd86c0e`; root PID `39948`; non-main display `51`; window unfocused. Generic Electron only; mock Keychain and isolated owned data; no user app attachment or foreground automation.
- Native window bounds: `1366 × 994`. Canonical renderer viewport **1512 × 949 CSS pixels at 2×** is explicitly **emulated**, not native-fit acceptance. PNG: **3024 × 1898**.
- Exact prepared file route and served JavaScript bytes are witnessed. The current Markdown Detail, headings, bold/italic, ordered start `3`, nested list, monospace scrollable code, rule, literal HTML, unavailable link/image notices, and metadata are visible.
- Built-in dark appearance: explicit root `colorScheme: dark`, no root/body skin, fonts ready. Opposite simulated system appearance does not change the explicit dark state.
- Structure error/recovery and narrow `480`-pixel wrapping pass. Canonical pane/body are entirely within the screenshot. Runtime errors and unexpected requests: **0** each.
- Full product typography/shell is **not** proven: this standalone component fixture inherits its default font. Its bridge is simulated; no real extension, account, Host, child, native integration, or installation was exercised.
- Parent inspected the PNG. The owned run was explicitly stopped; four recorded app-process birth identities were absent, tool `remaining: []`; fifteen capture PID/group probes also returned absent. The view disposed; no browser/app/server remains from this capture. Unknown descendants are not independently enumerable evidence.
- Only the own allowlisted PNG/proof were published exclusively, with `proof.json` last. No Gallery or historical evidence writes.

Screenshot:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-detail-commonmark/detail-markdown-preview.png
```

Proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-detail-commonmark/proof.json
```

PNG SHA-256: `3e06321ac6e3bef3ce07b3d26a552baf1c80905f56c4a38b7b14cb1b5d1993c8`.

## Remaining Work and Non-Acceptance

This checkpoint does not close full SDK coverage, other documented APIs, interactive links/media, real extension flows, provider/native integrations, product/installed behavior, or end-to-end/human acceptance. The private earlier prototype was not adopted as shipped proof. Full Root build/type and earlier Graph/u2kf gaps remain separate and open. Restart Electron after the next separately authorized product rebuild to load these source changes; this checkpoint did not rebuild or replace your installed app.

Source receipts:

```text
/tmp/tockteam-detail-markdown-integrate-20261008.noindex-xxgrl2
```

Capture and cleanup receipts:

```text
/tmp/tockteam-detail-markdown-preview-20261008.noindex-AXtnzq
```
