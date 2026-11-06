# Native Artwork Pixels and Shared Job Capacity

The signed private Mac app passed the launcher artwork pixel cases on November 7, 2026 (Asia/Shanghai). Native execution 20329 ended with exit 0 after two clean app quits and supervised process cleanup. This is a finite native drawing checkpoint; task `.10.3.3.3` and the full compatibility goal remain open.

The verifier source is committed at `d44b4c58389ef39db62cb58900c0afa96856218b`. The app reuses the accepted signed XJCoE7 package, result `15f557876d043b5dd54fe47555a60e7ced956c1b333364e0d46a69c1cae3ac39`, ASAR `5fd038787bc1aea4322075ab993d7a81734d59ef6e023eedf8044de84f943e03`, native addon `154cf98d92811b5f3d3b1a0187b57768e967c10baaffac6ea063e30dfb047610`, and bundle seal `960946758467d1827ceba42ddccee4045b3d0fe5a9bbc9ae25f8a32d3e3625c8`. No product/native code changed for this verifier. The package source-map binding is retained; this does not claim that the entire app was rebuilt from the verifier commit.

| Check | Observed Result |
| --- | --- |
| Canvas and color samples | All 21 native outputs decoded to 80 × 80 sRGB samples; 18 palette tile colors and white centers passed the original two-channel tolerance. |
| Original orientation | Red/blue top quadrants and green/yellow bottom quadrants matched their exact interior colors in both artwork outputs. |
| Transparent padding | Tight and padded inputs produced byte-identical native PNGs, SHA-256 `752c9de2b1a3c6580a8bb96bf69c1ba1a1e9a4f2b2c26b23f8b7e29d901a3c00`. Both have alpha bounds [21,9]–[58,70]. |
| Relative size | Artwork bounds span 38 × 62 pixels; symbol tiles span 68 × 68. The retained ranges account for antialiased edge pixels. |
| Blank and malformed input | The blank output is transparent across every pixel. A header-valid PNG with no IDAT rejected asynchronously; four malformed argument forms rejected synchronously. |
| Shared capacity and recovery | Both mixed batches admitted four symbols and four artworks, refused ninth symbol and artwork submissions, then completed all eight jobs. Capacity recovered after malformed decode and missing-symbol failures. All 40 queued jobs settled. |
| Mixed output identity | Root's later read-only comparison matched all 16 mixed-output digests and byte counts to the corresponding retained, pixel-checked sequential outputs. The runtime mixed-output pixel sampler was not replayed. |
| Reopen and isolation | Two native ABI-6 constructor probes closed; the second session remained empty and did not replay the drawing matrix. No extension was installed or executed, no native menu was applied, and no screenshot was taken. |

Root inspected all 21 original output PNGs. They show the expected quadrant orientation, transparent blank, and recognizable white star on each colored tile. This visual check does not establish exact system-glyph identity across names or complete symbol fidelity.

The consumer recorded 79 process identities and the supervisor 51, with 17 overlapping identities (113 in the observed union). These counts are not added as independent actors. Both cleanup checks passed, with no remaining owned processes or unowned marker matches. All five payload-integrity flags passed, all 14,275 protected file entries remained unchanged, and no SecurityAgent appeared. HOME was preserved, both launches used the mock Keychain, and each window was placed before display with focus disabled and showInactive.

Launcher page/console errors and failed requests were empty. Main diagnostics were not empty: each session retained one `launcher:theme-sync` missing-handler warning and one `desktop:tocktutor-dispatch-next` sender-unavailable warning. The raw session output is preserved without filtering in `evidence/consumer-result.json`; their source is being investigated separately. No whole-app diagnostic-free claim is made.

The final four focused Node selectors passed 60/60, and the direct strict TypeScript 6.0.3 noEmit check exited 0. The first aggregate passed 60 tests but failed typing; type-only test/declaration corrections preceded the final run. Earlier fixture and pixel helper logs retain their synthetic-test corrections and are not represented as clean multi-case RED/GREEN cycles. Source, Root launch, and independent launch reviews applied code simplification, security/hardening, and performance perspectives with zero current material findings.

The four raw input PNGs and 21 native output PNGs below are exact byte copies. The malformed input is intentionally undecodable. The original consumer remains marked publication=false; this derived report publishes only the allowlisted evidence after actual exit, cleanup, integrity, and visual checks.

Cancellation and environment teardown with pending jobs remain unverified. Exact glyph identity, exhaustive image/symbol fidelity, installed-account/provider/physical/human acceptance, the 735.324 ms saved-menu pause, and the full 37-group/131-clause goal with exactly three exclusions plus approved extras remain open. The prior native64 memory-floor failure and failed older producers are not replayed or reclassified here.
