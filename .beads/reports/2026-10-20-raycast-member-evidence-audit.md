# Member Evidence Audit

At source `42b0ddd1`, all **37 groups / 131 exact member clauses** are accounted for, with **214 matching source/test path pins** and **579 matching ledger pins**. Independent read-only review checked the member map and applied all three review references. This completes the finite evidence reconciliation; **full source review, full behavior verification and product acceptance remain incomplete**.

The map contains **117 clauses with bounded source/test evidence**, **4 partial clauses**, **1 missing clause**, **6 verification gates** and **3 explicit exclusions**. A named test or source anchor does not prove every input, prop or behavior in a clause. Only 21 clauses have a named test included in the fresh picker regression, and that is not a whole-clause pass. The adjacent JSON retains each clause, source evidence, exact literal/template test declarations, current spans and proof limits.

Total confirmed findings: **6** — **3 open**, **3 fixed**. Four are requirement gaps; two are documentation/evidence defects. Counts in the separate picker-development report describe that slice and are not additional current requirement gaps.

1. **P2 — Pushed Forms lose or borrow saved choices.** Impact: reopening the same explicitly keyed editor loses its accepted value; a different keyed editor can borrow it after restart. Affected: `src/trusted-raycast-compat-api.ts:412`, `src/user-raycast-child.ts:771`, `tests/user-raycast-form-persistence.test.ts:164`. **Reproduced, unfixed:** two public first-party RED cases failed, while their saved cache tuple was verified. Those tests are intentionally saved in `d76f3278`. Stable-root persistence remains separately supported; the unidentified-screen policy is unanswered.
2. **P2 — Production Main lacks generic OAuth registration and presentation.** Impact: reusable injected-provider authorization exists, but the product does not supply its generic provider registration/presenter. Affected: `src/main.ts:2667` and `src/user-raycast-manager.ts:314`. **Open, source-confirmed:** independent provider/callback details and actual account/native proof remain prerequisites. No credential exposure or observed real-provider failure is alleged.
3. **P2 — Native-menu SVG has no source path.** Impact: native artwork accepts PNG/JPEG/GIF/WebP while browser SVG support does not supply native SVG rendering. Affected: `src/user-raycast-menu-artwork.ts:43` and `src/user-raycast-menu-native.mm:185`. **Open, source-confirmed:** no native decoder/paint test ran, and no private or conditional decoder capability was assumed.
4. **P2 — Closed picker selection was only placeholder text.** Impact: the visible choice had an empty programmatic input value. Affected: `src/launcher-user-raycast-fields.ts` and `src/user-raycast-renderer.ts`. **Fixed at source/DOM scope** in `a02ab3bd`, `10dfbf2c` and `42b0ddd1`: parent **143/143**, independent **39/39**, noEmit **0**; counts overlap. Actual browser/native/IME/assistive-technology and installed acceptance remain open. See `2026-10-20-raycast-picker-selected-value.md`.
5. **P3 — Current ledger limitations contradicted completed source work.** Impact: stale picker-placeholder and missing-Brown sentences obscured the actual remaining native proof limits. Affected: `.beads/reports/2026-10-17-raycast-compatibility-ledger.json`. **Fixed and reviewed:** the current limitation paragraphs are coherent; historical reports are unchanged. Current Form gaps are recorded separately from the older captured source inventory.
6. **P3 — Evidence ranges and shorthand titles were inaccurate.** Impact: eleven source/test paths exceeded EOF or excluded a named test; eleven title records used shorthand descriptions. Affected: prior aggregate B and the member-evidence generator. **Fixed and validated in normalized D:** the TypeScript parser resolves actual test-call literals/templates and full spans, all ranges fit current EOF, and old ranges/titles remain recorded. No test module executed during this metadata correction.

## Member Map

These counts show exact membership, not passed clauses.

| Requirement Group | Member Clauses |
| --- | --- |
| `collections-core` | 5 |
| `collection-dropdown` | 6 |
| `collection-accessories` | 3 |
| `grid-artwork` | 2 |
| `detail-markdown` | 3 |
| `detail-metadata` | 3 |
| `forms-basic` | 3 |
| `forms-choices` | 3 |
| `forms-date` | 3 |
| `forms-files` | 4 |
| `forms-presentation` | 3 |
| `forms-remembered` | 3 |
| `actions-variants` | 3 |
| `actions-open-with` | 3 |
| `actions-panel` | 4 |
| `common-shortcuts` | 4 |
| `navigation` | 4 |
| `storage` | 3 |
| `cache` | 3 |
| `preferences` | 4 |
| `feedback` | 4 |
| `environment` | 5 |
| `clipboard-selection` | 4 |
| `application-reads` | 3 |
| `application-file-effects` | 3 |
| `arguments-context` | 3 |
| `command-launch-metadata` | 3 |
| `menu-api` | 3 |
| `menu-lifecycle` | 4 |
| `background-refresh` | 4 |
| `oauth-pkce` | 4 |
| `images-enums` | 4 |
| `install-recovery` | 4 |
| `native-helpers` | 3 |
| `node-runtime` | 3 |
| `unsupported-services` | 3 |
| `final-product-gates` | 5 |

## Open Decisions and Proof Gates

The SDK-menu restart/lifetime question and unidentified Form screen persistence question remain unanswered; no answer is inferred. Color Picker restrictions remain. Actual provider/callback/revocation and secure OS-store results; AppKit drawing/tracking/special keys/AT/focus and clipboard/Finder/selection/paste effects; guarded extended-display screenshots; the current real-command boot/render/action/effect matrix; actual SDK/helper/notices/license reconciliation; coordinated full-root/build/stage and a permitted installed smoke; and human acceptance remain open. The unavailable guard is a verification limit, not a product bug or launch permission.

No new behavior test was needed for this documentation-only publication. The Form RED and picker regression retain their exact commands, hashes and once-only process custody in the proof artifacts. The independent read-only review ran no tests and started no app, native or account operations. The original keyword-only system draft was rejected, prior aggregates remain historical, and older source reports were not retroactively updated. The installed app is unchanged; restart Electron after a later permitted updated build/install. Full Goal completion and `requirementAuditComplete` remain false.
