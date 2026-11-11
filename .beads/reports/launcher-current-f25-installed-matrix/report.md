# Current f25 Installed Matrix

Confirmed product findings: **0** in these four bounded scenarios. All four app scenes completed; their reports and raw evidence were byte-verified in four separate commits. Scene tooling findings total **16**, all fixed and numbered in the owning reports. Six shared publisher preparation findings are listed below. All three review references were applied.

Signed product `f25c66a94cc73bd803dc31f2edf862e6cdeb0241`, harness source `add30a15fa6973fcf3d9ccc140a3e88aed784ca4`. The unchanged signed package was reused. Current evidence covers three bundled commands plus twelve commands from nine exact approved external builds. The selected-command matrix separates controlled rendering, expected refusal and fixture effects.

| Command | Render Evidence | Action | Observed Effect or Limitation |
| --- | --- | --- | --- |
| `google-chrome/search-tab` | Fixture Tab | Back to Search | Fixture data only; native effect not exercised |
| `translate/translate` | 你好 | Back to Search | Fixture data only; native effect not exercised |
| `kill-process/index` | FixtureProcess | Back to Search | Fixture data only; native effect not exercised |
| `visual-studio-code/index` | Fixture Project | Back to Search | Expected guarded application lookup denial; no native launch |
| `google-chrome/new-window` | No successful view claimed | window-close-refused | Error: HUD is unavailable for this owner |
| `color-picker/pick-color` | No successful view claimed | window-close-refused | Error: Window closing is unavailable or no longer current |
| `translate/instant-translate-copy` | No successful view claimed | selection-refused | Error: HUD is unavailable for this owner |
| `slack/search` | No successful view claimed | oauth-credentials-refused | Error: OAuth credentials are unavailable |
| `notion/search-page` | No successful view claimed | oauth-credentials-refused | Error: OAuth credentials are unavailable |
| `spotify-player/nowPlayingMenuBar` | No successful view claimed | oauth-credentials-refused | Error: OAuth credentials are unavailable |
| `brew/services-menu` | Controlled Brew menu | brew-fixture-action | Error: HUD is unavailable for this owner |
| `color-picker/menu-bar` | Saved-color menu | saved-color-copy-refused | Error: Copy is unavailable for this owner |

The three bundled commands retained their tested preferences and restart state: Translate Auto Detect to French, Kaomoji query/disabled state, and Can I Use query/preferences and 14 detail rows. Kaomoji copy and Can I Use browser opening were refused. Translate’s capture shows the saved language banner and an empty query; it does not prove a live translation. Seven canonical captures were inspected across Views and Bundled.

| Scene | Original Outer Result | Corrected Readback | Retired Sampled Actors | Preserved Profile Entries | Captures |
| --- | --- | --- | --- | --- | --- |
| Views | 33392: exit 0 | Not needed | 154 | 1,621 | 4 |
| Guards | 67591: exit 1 | 55538: exit 0 | 161 | 1,619 | 0 |
| Color | 69772: unknown after interruption | 62990: exit 0 | 113 | 1,414 | 0 |
| Bundled | 14847: exit 0 | Not needed | 176 | 1,384 | 3 |

Counts are per scene and are not summed as distinct processes or files. Every scene preserved the same 16,635 protected files, removed both owned roots, kept the signed source package, passed recorded app/supervisor checks and had no SecurityAgent or native focus. Guards has seven original Main spawn/close traces but only four app and five supervisor OS samples; two fast commands are explicitly unsampled. Color has one app witness and zero independent supervisor child samples. No original outer exit was rewritten or inferred.

The clause ledger retains all four historical receipts and adds the current proofs as explicit reproofs. A reverse comparison removes only the new amendment and four reproof arrays and reproduces the entire previous ledger. Counts remain **84 receipt keys, 77 bounded Desktop clauses and 71 bounded installed clauses**. All 37 groups, 131 clauses, exactly three exclusions, six adjacent controls, historical anchors, clause states and false full-acceptance flags remain unchanged.

Remaining acceptance includes the approved real-provider sample with confirmed cleanup, actual OS link delivery/native presentation where required, and remaining human acceptance. This matrix does not grant account, Keychain, global input, native action or system-wide install authority and does not complete the goal.

Shared publisher preparation findings: **6**, fixed before publication.

1. **P2 — Fixed:** `publish-archives.mjs` assumed one revision/actor/profile schema for all scenes, which would reject bundled and guarded records. It now checks the actual equivalent fields against exact expected values; all three publications passed.
2. **P2 — Fixed:** Reserved output names rejected the raw verification alias. The original receipt now publishes as `proof-verification.json`; the normalized index has a distinct name.
3. **P2 — Fixed:** Bundled lacks a childCensus object, which would lose an undefined index field on JSON roundtrip. Its exact child counts now populate the equivalent census; the index roundtrip passed.
4. **P2 — Fixed:** Some source bytes were first read after output staging. All archive and extra-helper bytes now pass hash and identity checks before staging; each written copy is checked again.
5. **P2 — Fixed:** The read-size limit was checked only after allocation. The file size is now bounded before reading and checked again afterward.
6. **P2 — Fixed:** The reviewed publication plan was not retained. Each publication now includes its exact plan bytes and their hash in the index.
