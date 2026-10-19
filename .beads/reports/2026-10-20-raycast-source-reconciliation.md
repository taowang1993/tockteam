# Current Raycast Source Reconciliation

At `09f0a56c`, all **37 ledger groups** have current source/test/report anchors. Parent verification checked **38 symbol anchors in 28 files**, **120 test references across 77 files**, and **209 prior-report references across 92 files**, with no broken reference or stale anchor text. This is a source/evidence index, **not a complete member-by-member behavior audit**. Source presence and old reports do not establish current native, installed or full-product acceptance.

## Confirmed Remaining Source Gaps

Total confirmed remaining source gaps in this reconciliation: **3**, all **P2**, still open. These are incomplete supported paths, not three new introduced regressions.

1. **P2 — Production generic OAuth wiring.** `src/main.ts` supplies secure credentials but no production generic registration or URL presenter. The generic SDK/Manager authorization path is implemented and fake-provider tested; provider-approved configuration and the remaining independent callback/cleanup behavior are incomplete under `.8.37`. No actual provider failure or account state is inferred.
2. **P2 — Larger pinned source trees.** `src/user-raycast-registry.ts`, `src/user-raycast-git-source.ts`, `src/user-raycast-install.ts` and the source DTO retain a 128-file limit. Current inert review rejects Spotify's 188 and Linear's 485 source files, both below 16 MiB. `.8.13.14` tracks separate bounded source intake while retaining installed limits; implementation has not begun.
3. **P2 — Native-menu SVG artwork.** `src/user-raycast-menu-artwork.ts` and `src/user-raycast-menu-native.mm` carry PNG/JPEG/GIF/WebP through the shared pool and native bitmap decoder, but no SVG native path. Browser/Grid passive SVG already exists. Decoder/paint proof is a separate open gate; no native SVG capability was inferred from a type identifier or a conditional API.

## Source and Evidence Map

Each row names one current symbol anchor. The adjacent JSON retains every mapped test/report path and current evidence hashes. Counts are references, not passed tests. All native/platform, installed and human gates remain open where applicable.

| Requirement Group | Primary Current Anchor | Test References | Prior Report References |
| --- | --- | --- | --- |
| collections-core | `src/trusted-raycast-compat-api.ts:177` | 1 | 5 |
| collection-dropdown | `src/launcher-user-raycast-fields.ts:77` | 2 | 6 |
| collection-accessories | `src/user-raycast-list-accessories.ts:83` | 3 | 5 |
| grid-artwork | `src/user-raycast-grid-content.ts:177` | 2 | 10 |
| detail-markdown | `src/user-raycast-detail-content.ts:18` | 3 | 6 |
| detail-metadata | `src/user-raycast-detail-metadata.ts:33` | 2 | 4 |
| forms-basic | `src/trusted-raycast-compat-api.ts:541` | 2 | 4 |
| forms-choices | `src/launcher-user-raycast-fields.ts:77` | 3 | 7 |
| forms-date | `src/user-raycast-date-expression.ts:216` | 3 | 5 |
| forms-files | `src/user-raycast-file-picker.ts:7` | 1 | 3 |
| forms-presentation | `src/user-raycast-renderer.ts:518` | 3 | 4 |
| forms-remembered | `src/trusted-raycast-compat-api.ts:412` | 2 | 1 |
| actions-variants | `src/trusted-raycast-compat-api.ts:618` | 3 | 6 |
| actions-open-with | `src/trusted-raycast-compat-api.ts:633` | 3 | 2 |
| actions-panel | `src/trusted-raycast-compat-api.ts:677` | 3 | 3 |
| common-shortcuts | `src/user-raycast-common-shortcuts.ts:12` | 3 | 2 |
| navigation | `src/trusted-raycast-compat-api.ts:364` | 3 | 2 |
| storage | `src/user-raycast-storage.ts:10` | 3 | 1 |
| cache | `src/user-raycast-cache.ts:111` | 3 | 1 |
| preferences | `src/user-raycast-preferences.ts:25` | 4 | 6 |
| feedback | `src/user-raycast-toast.ts:43` | 5 | 9 |
| environment | `src/trusted-raycast-compat-api.ts:563` | 5 | 3 |
| clipboard-selection | `src/user-raycast-clipboard-api.ts:12` | 4 | 8 |
| application-reads | `src/user-raycast-applications.ts:25` | 4 | 3 |
| application-file-effects | `src/user-raycast-application-open.ts:5` | 4 | 1 |
| arguments-context | `src/user-raycast-launch.ts:139` | 5 | 11 |
| command-launch-metadata | `src/user-raycast-launch.ts:110` | 4 | 12 |
| menu-api | `src/user-raycast-menu.ts:31` | 4 | 8 |
| menu-lifecycle | `src/user-raycast-menu-lifetime.ts:5` | 4 | 9 |
| background-refresh | `src/user-raycast-menu-refresh-scheduler.ts:25` | 4 | 11 |
| oauth-pkce | `src/user-raycast-oauth.ts:119` | 4 | 7 |
| images-enums | `src/user-raycast-image-constants.ts:10` | 4 | 24 |
| install-recovery | `src/user-raycast-install.ts:152` | 5 | 3 |
| native-helpers | `src/user-raycast-file-modes.ts:18` | 3 | 6 |
| node-runtime | `src/user-raycast-manager.ts:191` | 4 | 3 |
| unsupported-services | `src/user-raycast-unavailable-services.ts:156` | 2 | 1 |
| final-product-gates | `tests/fixtures/raycast-compatibility-matrix.json:4` | 3 | 7 |

## Reconciled Historical Notes and Open Gates

Earlier missing-source notes for clipboard selection/paste, executable helpers, source outputs, HTTP/Finder images, date expressions/calendar, form traversal/activation, action search, no-view refresh controls and Node streams are superseded by their saved finite source proofs. Brown, independent package/source identity and scoped vendor paths now have current source reports. The original source inventory remains a historical checkpoint. Neither an extra Grid section layout option nor unmeasured animation playback is counted as a confirmed missing requirement here; no Finder-backed Markdown syntax is claimed.

The existing question about whether SDK-opened menus survive restart is still unanswered. Its dependent persistence/lifetime change has not been made. Color Picker retains its existing restrictions. Actual guarded Desktop/native paint, keyboards/accessibility/focus, clipboard/application effects, provider approval/cleanup, the historical Linear warning, ten-real-command-plus-existing-three runtime matrix, final full-root/build/stage/installed proof, notices/licensing and human acceptance remain incomplete. An unavailable guard is an unverified check, not a confirmed product bug or launch authority.

The parent checked the mechanical inventory and rejected stale line/gap drafts before accepting this sparse index. No new test was needed for this document-only reconciliation; recent implementation tests keep their own exact scopes and receipts. All **574 ledger source pins** and the pinned Tinycast reference match. Full completion and `requirementAuditComplete` remain false. Only the finite census leaf `.8.4.4` closes; the full goal and parents stay active.
