# Canonical Raycast Collection Filters

## Scope and Ownership

`tockteam-qwzg.8.7.12` aligns the existing List/Grid filter controls with canonical browser guidance. It preserves the public API, private field acknowledgement, full 131-choice search, 64-option pages, keyboard/IME, queued actions, mounted Back and private stored-choice behavior. No plugin, theme, token or renderer-authority layer was added.

The browser-only module created by this parent was moved from `src/user-raycast-fields.ts` to **`src/launcher-user-raycast-fields.ts`**. Before moving it, its exact parent-owned SHA `b8d29524358d97f50bed1ea420d915ca3fe928948af1adcd972ccd24e5a07e82`, new-path absence and shared CSS SHA were checked. The new name is covered by the **existing** `src/launcher-*.{ts,tsx}` browser source registration. Owned caller/build/proof paths were updated. This resolved source discovery without touching the externally owned shared CSS or interpreting silence as permission.

`plugins/skins/src/client/tailwind.css` stayed exactly **`6135ee63bc5e9ef67c255b5a5048d58418ffd0f38eafd6ac04f72bd418c48524`**. No shared rebuild, user style overwrite, index, commit or push occurred.

## Design Read and Changes

Keep the compact utility flow; match the launcher's icons, readable semantic colors and focus states rather than redesigning its screen.

- Decorative Lucide **ChevronDown** replaces the text glyph. Selected choices have a decorative Lucide **Check**, so color is not their only state cue.
- Lucide's supplied icon nodes are rendered in the passed document's realm, without modifying a global document, drawing custom geometry or widening image authority.
- Popup visibility uses mutually exclusive **`hidden` / `flex`**, plus static **`fixed` / `box-border`** utilities. Chromium's hidden-overlay regression remains protected. Only live measured width/height/coordinates remain inline.
- Option buttons explicitly own box sizing, border reset, native appearance and inherited font; no global Preflight is assumed.
- Filter focus uses the inherited high-contrast foreground token; the existing shared brand-ring mapping was not edited.

## Confirmed Findings

Total confirmed findings: **4**, all fixed and verified. Parent applied the simplification, security/hardening and performance references.

1. **[P2] A new command reused a disposed filter when its local handle matched.** `src/user-raycast-renderer.ts` retired the old field but retained `searchAccessory`. Cold reopen could display its old value, ignore opening and skip the new command's initial callback. Actual preview v2 reached **Not Selected / Callback Count 0**. The focused replacement-session regression then failed before the fix. Retiring a field now clears that pointer. New-session identity, fresh controls, initialization and retired-button rejection pass; the final actual preview cold-reopens successfully.
2. **[P2] The popup's measured dimensions excluded its padding and borders.** `src/launcher-user-raycast-fields.ts` lacked `box-border`. Owned Chromium proved **x 1136 / width 378 / right 1514** in a 1512 CSS-pixel viewport, despite a requested width of 360. `box-border` fixes the calculation; source RED and final 1512/320 CSS-pixel checks pass.
3. **[P2] Keyboard focus fell below the required contrast.** With the actual launcher theme projection, built-in dark produced **2.224995164:1**. The owned browser and focused class guard failed before correction. Filter trigger/query/options/paging now use semantic foreground for focus, without a raw-color workaround or shared-style edit. Final query-focus contrast is at least **11.738:1** across all eight palettes.
4. **[P2] Visual selection depended only on a low-contrast background change.** The filter had no non-color selected mark. A focused DOM regression failed before adding Lucide Check. Final measured selected marks exceed **3:1**, retain `aria-selected`, and keep decorative SVG hidden from assistive technology. Unselected rows no longer inherit raised native button borders.

The initially missing shared source registration, placeholder glyph and static inline declarations were requested conformance work, not additional counted findings.

## Test-First and Source Evidence

The initial canonical checks were **17 pass / 2 fail**: missing source-registry coverage and missing Lucide/utility presentation. Additional box-sizing, replacement-session, focus and selected-mark regressions failed before their respective fixes. Outside-pointer behavior already passed and is not claimed as RED.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-filter-canonical-source.noindex-gQAOum
```

Final composite **317/317**, actual exit **0**, no skips. This is the prior 313 checks plus four canonical/reopen/outside checks.

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-search-dropdown-build.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-action-shortcuts.test.ts tests/icons.test.ts tests/dsh-lucide-icons.test.ts
```

**56/56**, exit **0**. The discovery check resolves the real renderer import against the actual shared `@source` entries; it does not add a private field source. Form, shortcut, focus/queue/retirement and icon regressions pass.

Focused TypeScript **6.0.3**: **6 roots / 238 files / 0 diagnostics**. Script/fixture syntax and scoped whitespace checks pass. `pnpm run typecheck` still exits **2** on the same **15 unrelated TockTutor/Graph diagnostics in six test files**; no repair or waiver. Shared `pnpm test`, product build/stage and installed smoke remain final coordinated gates, not passed by this preview.

## Owned Rendered Evidence

The existing `scripts/user-raycast-search-dropdown-proof.mjs` was extended. It reuses its actual first-party child/Manager/renderer, private data, shared Tailwind registry, pinned DSH sheets, capture and exclusive publication helpers.

Theme switching uses the actual `applyLauncherTheme` function extracted unchanged from the owning launcher, plus the canonical skin catalog. The reusable fixture also loads DSH body-scoped sheets, so the owner's resolved tokens are projected onto that fixture scope, as in the existing Settings proof. Expected catalog foreground/background are compared to **computed** control colors; matching theme attributes alone is not accepted. This remains a finite component/owner-function proof, not full product ThemeService composition.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-filter-canonical-ui-v5.noindex-wMjljz
```

Final preparation producer **31279** exited **0**; preparation owner `248b40ab-924d-4b57-9f1e-087222d709c1` stopped **7** recorded processes, none remaining.

Final UI owner **`5df6ee14-be0b-47ba-a4a9-ca3b1de9bcfb`**, root **31489**, display **106**. Loaded runner matched `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`. Capture actual exit **0** was collected before inspection.

- **8 palettes:** built-in light/dark and Navy/Jade/Ember light/dark. Each uses the **opposite emulated system appearance** and reduced motion.
- In each palette: default/selected, no match, callback error/recovery, loading and no-options states; computed catalog colors; ordinary text at least **4.832895561:1**; chevron/selected marks at least **3:1**; visible 2px high-contrast keyboard focus.
- App-scoped outside click preserves the clicked search field's focus; Escape restores trigger focus. Synthesized composing-key events remain unconsumed. These are not physical OS input/IME claims.
- No running filter animations; popup containment at **320 CSS pixels**; complete 131-choice search with at most 64 visible options; keyboard selection; List/Grid remount; mounted Back without duplicate initialization; fresh stored-choice reopen.
- **11 inspected PNGs**, each **1512 × 949 CSS / DPR 2 / 3024 × 1898**. The three canonical List/error/Grid captures are built-in dark with no root/body skin. Named captures are separately labeled.
- **0 native calls / runtime errors / unexpected requests**. Manager closed; command groups **31589, 31628, 31639** are all included in explicit supported STOP's **8** recorded processes; **`remaining: []`**.
- **204** source/input pins matched before exclusive allowlisted publication. Public STOP data is labeled as transcribed, not raw SDK output. Native/full-app/installed/human acceptance remain false. Geometry is CDP-emulated, not native-fit evidence.

Published proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-collection-filter-canonical/proof.json
```

Canonical image:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-collection-filter-canonical/collection-filter-list.png
```

Separately labeled skin image:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-collection-filter-canonical/collection-filter-navy-dark.png
```

## Failed and Superseded Attempts

All roots and clocks were fresh; every supported launch was explicitly stopped, no descendants remaining. No failed capture or earlier baseline was replaced.

- First preview `ui.noindex-4veKvM`: actual overflow RED; owner `fe0ad2ee-940a-4a18-841b-70f44c1af4bb`, STOP **5**.
- Preview v2 `ui-v2.noindex-Z1iEd9`: cold-reopen failure; owner `6eae612c-a9bc-4bdc-bcda-8f4db8e9ee14`, STOP **7**. Its initial theme attributes did not prove computed palette propagation; the fixture's DSH body scope shadowed root values. That proof setup was corrected and not counted as a product finding.
- Preview v3 `ui-v3.noindex-XshCoZ`: genuine focus-contrast RED after correcting palette propagation; owner `d6d58874-ece3-4a7a-8076-96ed4bf21763`, STOP **5**.
- Preview v4 `ui-v4.noindex-4MGznE`: broad flow passed, then inspection prompted the non-color selected marker/native-border cleanup and stronger outside/IME checks. Owner `5fa56bb2-eda1-4688-972f-f739a477e697`, STOP **7**. Its captures remain unpublished; only final v5 was published.
- Corresponding first/v2/v3/v4 preparation owners stopped **8 / 7 / 7 / 8** recorded processes respectively, none remaining.

## Remaining Goal Scope

This closes only canonical collection-filter source/component behavior. Full ImageLike controls, remaining Forms/Detail/actions/SDK/native/menu/PKCE/install/cache requirements, final real-command matrix, coordinated root gates/build/stage, installed proof and human acceptance remain open. Goal `83d73689-0364-417f-818a-3d869ecd1bd6` is not complete.

The running Electron product was not rebuilt or refreshed. Start or restart Electron after the coordinated final build is ready; no restart of the user's app was performed here.
