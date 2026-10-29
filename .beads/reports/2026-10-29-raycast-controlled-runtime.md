# Controlled Real-Command Runtime Results

The owner selected **Run With Test Data** on October 29 for the nine exact reviewed outputs. The 12 selected commands were checked through the production installer/Manager/Node child with first-party controls installed before target loading. The original output digests are unchanged. The [proof](2026-10-29-raycast-controlled-runtime.json) records exact identities, source checkpoints, terminal receipts, fixture corrections, all 734 current source pins and separate outcomes. Tinycast remains the pinned macOS behavior reference; the overall goal remains incomplete.

The corrected batch at `2813cc74` reaches ready for nine commands. Spotify, Slack and Notion stop at the independent provider-registration boundary in the final corrected empty-credential-store run. Ready does not imply that a later view, action or native effect works; the table preserves those distinctions.

| Command | Startup | Display Evidence | Action Evidence | Effect Evidence |
| --- | --- | --- | --- | --- |
| kill-process / index | Ready | System ICNS Artwork Rejected | Not Run | Not Run |
| color-picker / menu-bar | Ready | Menu Projection | Not Run | Not Run |
| color-picker / pick-color | Ready | No View | Launch Completed | Synthetic Picker Cancellation |
| google-chrome / new-window | Ready | No View | Launch Completed | Synthetic AppleScript Result |
| google-chrome / search-tab | Ready | Actual Main/Renderer Screen | Unavailable Quicklink Verified | Explicit Refusal; No Host Native Call |
| google-translate / translate | Ready | Actual Main/Renderer Screen | Language-Set Popup | No Translation Request |
| google-translate / instant-translate-copy | Ready | No View | Launch Completed | Empty Test Selection and HUD |
| spotify-player / nowPlayingMenuBar | Provider Registration Required | Not Reached | Not Run | Not Run |
| visual-studio-code-recent-projects / index | Ready | Missing Private Test Database State | Not Run | Not Run |
| slack / search | Provider Registration Required | Not Reached | Not Run | Not Run |
| brew / services-menu | Ready | Synthetic Service Menu Projection | Not Run | Synthetic Service Inventory |
| notion / search-page | Provider Registration Required | Not Reached | Not Run | Not Run |

Total confirmed implementation defects: **2**, both fixed and verified.

1. **P2 — Translation language lists exceeded the preference parser’s per-dropdown cap.** Impact: the actual 250/250/249 language lists prevented both Google Translate commands from opening. Path: `src/user-raycast-preferences.ts:45`. Commit `72676a2a` admits 256 choices per dropdown while retaining 128 preference definitions, the 65,536-byte normalized schema limit and existing string/value/getter checks. A public 250-choice/last-selection test failed first; 257 choices and oversized metadata still fail after the fix. Both exact unchanged outputs now start, and the actual Translate screen and language-set popup are verified. Luna supplied the two-path change; parent reviewed and independently verified it.
2. **P2 — An absent convenience action crashed Chrome’s tab actions.** Impact: `Action.CreateQuicklink` was undefined, so the whole tab view failed even before that service was invoked. Path: `src/trusted-raycast-compat-api.ts`. Commit `2813cc74` renders CreateQuicklink, CreateSnippet and ToggleQuickLook through the existing action projection. Their Raycast-only effects fail clearly when invoked and never call success callbacks, matching the pinned reference’s behavior. The public check failed before the source fix; actual Chrome now displays the synthetic tab and reports the unsupported Quicklink effect on click. No Quicklink/Snippet/QuickLook service was introduced.

The source fixes pass 64/64 focused checks with no skips, and the proof helpers pass 18/18. TypeScript no-emit and whitespace checks pass. Parent applied all three review references; no introduced review finding remains. Counts describe different selected files; historical RED, agent and intermediate runs are not added to these counts.

The [Chrome proof](2026-10-29-raycast-reviewed-commands/chrome/proof.json) and [Translate proof](2026-10-29-raycast-reviewed-commands/translate/proof.json) use the unchanged selected Main ownership/IPC/preload, real reviewed command, controlled Node wrapper and production inert renderer. Both use built-in dark with no skin at 1512×949 CSS pixels and 2× scale; every PNG is 3024×1898. The four allowlisted screenshots were published transactionally after complete cleanup. Chrome has zero browser errors/requests and zero Host native calls; its unsupported-action feedback is an expected command outcome. Translate’s screen and popup pass the same checks. These are selected-scene proofs, not a full Desktop/package/native-menu/installed or human acceptance claim.

![Chrome Test Tab](2026-10-29-raycast-reviewed-commands/chrome/command-dark.png)

![Translation Language Sets](2026-10-29-raycast-reviewed-commands/translate/language-set-dark.png)

All three headless runs are terminal with 69 observed actors stopped, 4,696 protected files unchanged in each run and all nine input bundles unchanged. The two successful UI runs stop 19 observed actors with 4,695 protected files unchanged each. The separate failed UI selector run also stopped its 10 actors and changed no protected file. No retired process IDs were re-probed. Controlled callbacks and canned process responses are test instrumentation; they do not establish OS confinement or actual native effects. The Color Picker helper itself was not run: its spawn received a synthetic cancellation. Chrome’s AppleScript and Brew’s service command received synthetic responses; no real app or service was changed.

The following limitations remain separate from the two repaired defects. Kill Process’s ordinary system-process case uses an absolute system ICNS image outside the approved asset snapshot and still fails artwork projection; this is tracked as `tockteam-qwzg.8.7.14`. VS Code was given no personal recent-project database, so populated-data behavior remains unverified. Translation text/network/copy, selected-color completion, remaining actions and real native/menu behavior still need controlled or separately authorized proof. Spotify/Slack/Notion need independent provider registrations; no real credentials, accounts or provider login were used. Linear remains unadmitted under the existing file/byte limits in `tockteam-qwzg.8.13.15`. Full source review, requirement audit, final coordinated product build/stage/package/installed checks and human acceptance remain open.

The installed app and root product outputs were not updated. A later rebuilt Electron app is needed to receive the source fixes. Beads: `tockteam-qwzg.7.28` remains in progress; its controls, two source fixes and repaired-screen verification are finite completed slices. No push occurred.
