# Existing TockTutor Actions to Connect to the Palette

## Recommendation

**Yes: expose existing actions before implementing new features.** The command palette should be another entrance to the same actions, dialogs, and safety checks used by the current interface—not a parallel implementation.

From the 71 unrepresented commands in the referenced inventory:

- **Start with 24 entries:** 21 workbench actions and 3 already-published Desktop note actions.
- **Then add 6 tab-navigation entries:** reuse existing tab activation and the existing arrow-key cycling behavior; add only the small target-selection wiring.
- Keep shared application actions with their existing settings, skins, vault, and Desktop owners.
- Do not add placeholders for capabilities that only have related functionality.

This is a source-level action-availability recommendation, not a new bug audit or runtime acceptance. A ready candidate may still need an existing callback passed into the palette or an existing dialog's open state exposed. No product implementation is included.

Reference inventory:

```text
/Users/taowang/research/tutor/obsidian-commands.md
```

## First Batch: 24 Existing Actions

Names in bold are proposed TockTutor command labels; the following quoted label is the corresponding captured Obsidian command. Source-owner abbreviations are defined below.

### Note Actions — 8 Entries

1. **Add Property** — `Add file property`. Reuse `setNoteAction('property')` and the existing `NoteValueDialog` submission through `onSetProperty`. Keep duplicate-name/frontmatter validation and the property's actual editing restrictions. Sources: R:6300–6319, R:6422.
2. **Rename Note…** — `Rename file`. Open the current Rename Note dialog through `setNoteAction('rename')`; reuse `onRenameTitle`/`renameActiveTitle`. Preserve the current supported document scope rather than advertising unrestricted filesystem rename. Sources: R:6300–6320, R:6418.
3. **Move Note…** — `Move current file to another folder`. Open the existing Move Note dialog through `setNoteAction('move')`; reuse `onMoveNote`/`moveActiveNote`. Sources: R:6300–6321, R:6419.
4. **Duplicate Current File** — `Duplicate current file`. Call the existing `duplicateNote` with the captured active note target. It already handles saving, revision checks, collision-safe copy names, tree refresh, and opening the copy. Do not recreate duplication through raw file writes. Sources: R:2051–2080, R:5958.
5. **Move File to Trash** — `Delete current file`. Reuse `onTrashCurrent`/`trashCurrent`, preserving recoverability. Do not substitute permanent deletion. Sources: R:3265–3293, R:6464.
6. **Merge Entire File With…** — `Note composer: Merge current file with another file...`. Open the existing `NoteMergeReview` through `setMergeOpen(true)`. Keep destination selection, preview, approval, and recovery; never make palette selection apply a merge immediately. Sources: R:6321–6322, R:6421.
7. **Find in Current File…** — `Search current file`. Reuse `openNoteSearch('find')` and the existing note-local find strip, not the vault search palette. Sources: R:5968–5974, R:6427.
8. **Bookmark Note… / Edit Bookmark…** — `Bookmarks: Bookmark...`. Reuse `openBookmarkEditor` and `BookmarkDialog`. Keep the existing create-versus-edit behavior when the current note is already bookmarked. Sources: R:6020–6024, R:6323–6338, R:6420.

### Tabs, Creation, and Sandbox — 4 Entries

9. **Close Current Tab** — `Close current tab`. Reuse `onCloseTab(focusedPaneId, activePath)`/`closeTab`; it already saves when needed and maintains the session, next selection, and reopen history. Disable when the focused view does not own a real closable note tab. Sources: R:3434–3474, P:27.
10. **New Base** — `Bases: Create new base`. Reuse `onNewBase('')`/`createBase('')`, matching the existing Add to Files → New Base action. Existing folder-scoped creation remains available in folder menus. Sources: R:4032–4060, R:6715.
11. **Open Today's Daily Note** — `Daily notes: Open today's daily note`. Reuse `handleDispatch` with a fresh `quick-action` event whose action is `daily`. This already opens today's note or creates it using the configured journal folder. Do not build another daily-note generator. Sources: R:916–936, R:966–989; M:4116.
12. **Open Sandbox Vault** — `Open sandbox vault`. Reuse `paneController.openSandboxVault()`. This handler already saves all drafts, uses the expected vault generation, switches through the existing remote, and reloads the workbench. It exists even though the current route does not expose a dedicated button/callback for it. Source: R:3107–3120.

### Note-Bound Views — 4 Entries

13. **Open Backlinks for Current Note** — `Backlinks: Open backlinks for the current note`. Reuse `openLinkedView(sourcePaneId, 'backlinks')` through the existing linked-view opener.
14. **Open Outgoing Links for Current File** — `Outgoing links: Open outgoing links for the current file`. Reuse the same opener with `'outgoing-links'`.
15. **Open Outline for Current File** — `Outline: Open outline of the current file`. Reuse the same opener with `'outline'`.
16. **Open Local Graph** — `Graph view: Open local graph`. Prefer the existing linked-view opener with `'graph'`, already labeled Local Graph, so the graph remains attached to its note. The existing graph panel's `onLoadGraph('local')` is also implemented; do not create a third graph-opening path.

For all four, retain the source pane/tab binding, pane-lifetime and vault checks, and pane limits. These are distinct from the generic sidebar view entries already in the palette. Sources: R:2090–2098, R:6443–6453; L:12; R:1658–1691 for the separate graph-panel loader.

### Files and Relative Paths — 3 Entries

17. **Show File Explorer** — `Files: Show file explorer`. Reuse the Show Files state change and ensure the existing sidebar is visible, respecting focus-mode/compact-window rules. Source: R:6205.
18. **Reveal Current File in Navigation** — `Files: Reveal current file in navigation`. Reuse `requestReveal()`, which opens Files and coordinates the existing reveal/scroll/focus behavior. Do not duplicate tree traversal. Sources: R:6025–6033, R:6100–6120, R:6460.
19. **Copy Relative Path** — `Copy current file path from vault folder`. Reuse the current Copy Path → Copy Relative Path action, `onCopyGraphPath(activePath)`, with the existing clipboard callback. This does not require native absolute-path authority. Source: R:6435.

### Sidebar Layout — 2 Entries

20. **Toggle Left Sidebar** — `Toggle left sidebar`. Reuse the Toggle Files Sidebar state change, `setSidebarOpen(open => !open)`, with the same effective visibility rules. Source: R:6224.
21. **Toggle Right Sidebar** — `Toggle right sidebar`. Reuse the current right-sidebar toggle, including its remembered view and File Properties/Assistant fallback. Do not replace it with a generic boolean that loses the selected view. Source: R:6252.

### Already-Published Desktop Note Actions — 3 Entries

22. **Copy Absolute Path** — `Copy current file path from system root`. Reuse `nativeNoteActions.run('copy-absolute')`.
23. **Open in Default App** — `Open in default app`. Reuse `nativeNoteActions.run('open-default')`.
24. **Reveal in Finder** — `Reveal in Finder`. Reuse `nativeNoteActions.run('reveal')`.

These three are already part of the optional `TockTutorNativeNoteActions` contribution. Keep its availability/busy state, active path, vault identity/generation, and native authorization. They do not require a new preload or IPC method. Sources: N:40–48; D:863–900; R:5946–5951, R:6436, R:6459. The open-default action is also available through the existing sidebar note menu and target-bound callback.

## Small Follow-Up: 6 Existing Tab-Navigation Actions

The earlier inventory did not locate dedicated commands. The underlying behavior is nevertheless present: tab clicks call `onActivateTab`/`activateTab`, and the tab strip's Left/Right arrow keys already wrap through the tabs. Reuse that behavior rather than building a new tab manager.

25. **Go to Next Tab** — `Go to next tab`. Select the next tab in the focused note pane using the existing wrapping rule.
26. **Go to Previous Tab** — `Go to previous tab`. Select the previous tab using the same rule.
27. **Go to Last Tab** — `Go to last tab`. Activate the final tab in the focused pane's tab-strip order; this is not a last-used-tab history feature.
28. **Go to Tab #1** — `Go to tab #1`. Activate the first tab in the focused pane.
29. **Go to Tab #2** — `Go to tab #2`. Activate the second tab if present.
30. **Go to Tab #3** — `Go to tab #3`. Activate the third tab if present.

The four last/numbered commands add a small target selector, not a new document/session capability. Keep this selection wiring small and consistent with the tab strip; disable unavailable slots and verify pane/tab identity at execution. Sources: P:13–21; R:3417–3421.

## Existing Actions Needing Their Own Owner's Wiring

These are not new feature implementations, but they are outside the palette's currently published note-action callbacks. Keep them as a separate pass rather than reaching into another owner's DOM or widening native authority casually.

- **Toggle Light/Dark Mode:** `desktopSkins.toggleTheme()` already exists. Contribute it from the skins owner with its existing readiness and disposal lifecycle. The controller throws before startup, so service presence alone is insufficient readiness. Sources: S:41–46, S:188–193; K:200–240.
- **Vault Access:** the existing `WorkbenchVaultDialog` and Desktop Open Folder as Vault workflow can serve palette access. Expose/hand off to that existing dialog or picker; do not invent separate dialogs just to reproduce Change Vault, Open Vault, and Manage Vaults labels. The current dialog shows the active vault and create/open/management actions; it is not evidence of a full recent-vault list. Sources: V:78–103, V:157–169, V:224–235, V:280; D:595–716.
- **Open Settings / Change Theme:** connect to the application's existing settings/appearance owner. Do not label the two-preference Workspaces and Panes panel as the full application Settings, and do not create another theme/skin picker. The private Desktop shell settings opener is not currently a workbench callback. Sources: C:239–288, C:347–348; U:289–313; K:254–268.
- **Close Window / Reset Zoom / Zoom In / Zoom Out:** these exist as Electron menu roles but are not in the published workbench native-note callback contract. They need an owner-scoped contribution using the existing close/save and zoom behavior. Do not emulate Electron from a generic browser component. Sources: M:4122, M:4148–4150; N:40–48.

**Useful related action:** Open in New Window is already published as `nativeNoteActions.run('open-window')`. It can be exposed cheaply as **Open Current Note in New Window**, but must not be claimed to implement the screenshot's generic blank `New window`. Sources: R:6413; D:873–875.

## Leave Out of the Existing-Action Batch

- **Add Alias:** list/property editing supports aliases, but there is no dedicated add-alias launcher. A safe command needs to reuse and focus the existing editor or supply a value-entry handoff without overwriting current aliases; generic Add Property is not the same action.
- **Clear File Properties:** individual removal is not a reviewed clear-all operation.
- **Close All Other Tabs / Focus on Last Note / New Tab:** bulk close, last-note focus semantics, and blank tabs need their own behavior/verification. They are not established by single-tab close, editor focus restoration, or New Note.
- **Create New Note in Current Tab / Create Note to the Right:** creation and splitting exist, but the current New Note dialog does not carry the requested placement, and dispatched creation records a new tab. Do not substitute Split Right for creating a new note on the right.
- **Create New Canvas / Create New Folder:** existing Canvas editing and automatic parent-folder creation do not establish standalone creation workflows.
- **Bookmark All Tabs / Bookmark Current Search:** note bookmarking and imported-search-bookmark opening do not implement these creation flows.
- **Insert Template:** creating a template note and inserting dates/times do not implement insertion of a chosen template into the current note.
- **Download Attachments / Copy Obsidian URL:** attachment support and protocol opening do not establish these commands; a share link must use TockTeam identity.
- **Line Numbers / Readable Line Length / Ribbon / Spellcheck Toggles:** these do not have established user toggles/preferences in the mounted route. Spellcheck rendering support alone is insufficient.
- **Toggle Default Mode for New Tabs:** the existing preference selects Source or Live Preview; verify the intended editing-versus-reading semantics before adding this as an Obsidian-equivalent toggle.
- **Reload Without Saving / Show Debug Info:** ordinary reload and Copy Diagnostics are not equivalent. Never bypass draft recovery to match a label.
- **Help / Release Notes / Claudian / Obsidian Sync:** no matching established workbench action was verified, or they require a separate product/plugin integration.
- **Open Command Palette:** the opening shortcut already works; adding a command that opens the palette from inside itself is not a priority.

Keep the 12 broadly represented screenshot commands from the reference inventory; do not duplicate them just to reproduce Obsidian labels. Search aliases or clearer labels can improve discovery. A separate Search Vault entry may expose the existing sidebar search presentation, but that is a clarity improvement to already-covered search, not another newly implemented search engine.

## Wiring and Verification Boundaries

- Extend the existing feature-local palette list using the same callable actions as the menus/buttons. Do not add a global command platform, plugin system, backend operation, or styling layer for this work.
- Close the palette and hand focus to existing dialogs/search strips correctly. Do not let palette focus restoration steal input focus from the next dialog.
- Preserve action-specific scope: Markdown editing, focused source pane, real tab existence, active vault generation, pane limits, native availability/busy state, and unavailable-document guards.
- Destructive/reviewed actions retain their existing save, recovery, and approval paths.
- Sort the empty-query list alphabetically if implementing the reference ordering improvement; preserve relevance ranking while typing.
- Before implementation, add failing regression checks for dispatch reuse, unavailable states, stale targets, and dialog focus handoff. Verify mounted UI through an owned extended-display Electron session before claiming user-flow parity. Native operations that cannot be safely exercised in that environment remain unverified rather than being inferred from mocks.

## Source Owners

All line references describe the on-disk source inspected on 2026-10-05. The semantic index was stale for the route, so current source was read directly.

```text
R: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx
N: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/native-actions.ts
D: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockbot-note-desktop/src/client-actions.tsx
P: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/pane-tabs.tsx
L: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/linked-note-pane.tsx
V: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/vault-dialog.tsx
U: /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/utility-panel.tsx
S: /Users/taowang/projects/tockteam/plugins/skins/src/client/skin-controller.ts
K: /Users/taowang/projects/tockteam/plugins/skins/src/client/plugin.tsx
C: /Users/taowang/projects/tockteam/src/client.ts
M: /Users/taowang/projects/tockteam/src/main.ts
```

## Status

Source investigation and recommendations only. The original inventory is unchanged. No product code, generated output, build/staging/runtime state, screenshot gallery, Git/index state, or other session's SDK/cache work was changed or accepted. Only this new report and Beads task `tockteam-ni1v` were written. No app was launched.
