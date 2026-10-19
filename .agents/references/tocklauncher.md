---
audience: agent
canonical: .agents/references/tocklauncher.md
owner: TockTeam
last_reviewed: 2026-10-02
---

# TockLauncher

_Last reviewed: 2026-10-02_

TockLauncher is TockTeam Desktop's native keystroke launcher. It selectively ports the reviewed Ueli `v9.29.0` behavior while keeping the Electron lifecycle, renderer, persistence, security boundary, platform effects, and product routing under TockTeam ownership.

## Product Boundary

- TockLauncher is a reusable Electron overlay inside TockTeam Desktop. It is not another application, DSH runtime, agent loop, plugin loader, or profile mechanism.
- Desktop owns the window, dedicated session, preload, IPC, native dialogs, persistence, provider adapters, action authorization, and all operating-system effects.
- Web and TUI receive no launcher authority. The launcher does not provide a TockTeam surface as `ctx.web` and does not change DSH Profile + Loader composition.
- The renderer receives bounded display data and opaque action IDs. It never receives executable authority, filesystem paths for selected grants, secrets, raw IPC, or generic shell, process, filesystem, or network access.
- Ueli is a design and compatibility source, not an ambient runtime or shipped second application. TockTeam keeps only reviewed dependencies, assets, notices, and behavior.

## Upstream Baseline

| Field | Value |
| --- | --- |
| Upstream | `https://github.com/oliverschwendener/ueli.git` |
| Pinned release | `v9.29.0` |
| Pinned commit | `c9670d61cb2576802adf99d95622c58538d265f3` |
| Runtime composition | 24 finite extension IDs in `src/launcher-contract.ts` |
| DSH runtime | `@deepseek-ai/dsh@0.1.2-rc.1` from `dsh-source.json` |
| License handling | `LICENSE`, `THIRD_PARTY_NOTICES.md`, and the launcher asset ledgers |

The pin in `LAUNCHER_COMPOSITION`, the package lock, `scripts/ueli/desktop-release-contract.json`, the asset ledgers, and package-feasibility tests are the local sources of truth. A research checkout is never a runtime dependency.

### Opening-Screen Ranking Provenance

The bounded opening-screen ranking and section-order behavior were reviewed against SuperCmd at commit `2da7b9e5dec0199a972a59cece402c85f729d5d7` (`/Users/taowang/research/launcher/SuperCmd`). TockTeam reimplements only that small ranking reference locally; it does not ship SuperCmd source or runtime code. Universal Raycast compatibility and Store downloads remain unsupported. The three bundled, build-pinned compatibility artifacts coexist with a separate Desktop-only path for a user-selected, reviewed local bundle or pinned public GitHub source command; installation alone does not establish command compatibility.

### Tinycast Behavior Review

The [Tinycast research snapshot](/Users/taowang/research/launcher/tinycast.md) covers `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9` (2026-09-27, AGPL-3.0). TockLauncher independently adapted four behaviors: a typed query can open File Search prefilled when enabled; macOS apps match English and Chinese bundle-name aliases without changing their visible names or IDs; local launch history breaks equally relevant typed-search ties; and a complete typed HTTP(S) address offers **Open in Browser** ahead of ordinary results instead of a web-search text action. No Tinycast source or runtime is bundled. TockLauncher already has bounded on-demand file search, inline calculator and color results, favorites, search history, and a typed web-search fallback for ordinary terms.

The direct browser result is a built-in TockTeam action, available on a fresh install even when Web Search is off; ordinary web-search results still obey their own enablement and instant-search toggle. Main validates the complete bounded address, rejects credentials, whitespace, backslashes and non-HTTP(S) schemes, and opens it through the existing default/custom-browser policy using an owner-bound opaque action. This one-off result cannot be favorited, excluded or learned from. There is no bare-domain guessing, renderer-selected browser IPC, Host-side fetch or DNS preflight for direct navigation; explicit loopback addresses can therefore open in the browser.

Do **not** copy Tinycast's automatic full application scan on every palette opening into the current `show()` path: TockLauncher's macOS discovery includes bounded native and localization work, and a full rescan revokes provider actions. If installed apps prove stale during a long-running Desktop session, first measure that case and consider a coalesced, nonblocking, application-only refresh. Do not port its JavaScriptCore extension host/store or AI/MCP loop: they would duplicate trusted-code and DSH authority. Clipboard history and external-window management add privacy and Accessibility scope without a demonstrated launcher need; TockTutor already owns notes. Tinycast's floating `NSPanel` is not an Electron window recipe.

## Deliberate TockTeam Scope

The Tockbot source reference names nine product destinations. TockTeam implements only the two real workspaces present in this product:

| Destination | Route |
| --- | --- |
| TockCoder | Existing coding workspace route |
| TockTutor | Existing notes and tutoring workspace route |

`src/launcher-navigation.ts` rejects every other destination. `src/launcher-specialists.ts` publishes only these two results. The launcher does not invent TockDriver, TockDesigner, TockSlider, TockSpeaker, or Contacts surfaces. Settings and side chat remain existing Desktop controls rather than fake top-level workspaces. This is an intentional product-scope difference, not an unfinished route map.

## Architecture

```text
TockTeam Electron Main
  ├─ LauncherLifecycleController
  ├─ LauncherOverlayController + LauncherWindowRegistry
  ├─ LauncherPersistenceRepository
  ├─ Ueli-Compatible Core Search
  ├─ Finite Provider Adapters
  ├─ LauncherActionStore
  ├─ Per-Artifact TrustedRaycastTrustStore + One TrustedRaycastManager
  │    └─ At Most One Reviewed Compatibility Child
  ├─ Workbench Route Delivery
  └─ Guarded Launcher IPC
       ▲
       │ launcher-preload.cjs
       │ persist:tockteam-launcher
       │
  launcher.html + launcher.js + launcher.css
       │
       └─ Ctrl/Cmd+, → canonical workbench settings
```

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Assembles the Desktop-owned launcher and native effects. |
| `src/launcher-contract.ts` | Pins composition and validates bounded search and surface payloads. |
| `src/launcher-security.ts` | Owns the dedicated session, CSP, web preferences, URL policy, permissions, and IPC sender guard. |
| `src/launcher-actions.ts` | Converts internal actions into owner-bound opaque action IDs. |
| `src/launcher-ipc.ts` | Registers search, invoke/cancel, surface-settings reads, and history handlers; rescan is a finite lifecycle action. |
| `src/launcher-window-ipc.ts` | Registers overlay controls and settings operations. |
| `src/launcher-window-controller.ts` | Owns shortcut registration, placement, reuse, dismissal, and post-invocation hiding. |
| `src/launcher-lifecycle.ts` | Projects dock, tray, startup, shortcut, relaunch, and quit settings onto Desktop. |
| `src/launcher-core-search.ts` | Combines the cached index, instant providers, favorites, exclusions, opening-screen sections, usage ranking, and provider status. |
| `src/launcher-provider-lifecycle.ts` | Coordinates provider invalidation and action revocation; provider idle methods and main own draining. |
| `src/launcher-persistence.ts` | Owns settings, index, logs, grants, backups, transactions, and encrypted values. |
| `src/launcher-navigation.ts` | Defines the finite TockCoder and TockTutor destination contract. |
| `src/launcher-workbench-navigation.ts` | Focuses/reuses the workbench and queues one latest route until readiness. |
| `src/trusted-raycast-{descriptors,trust,manager,contract,ipc}.ts` | Pins three artifacts, owns per-artifact installation, and authenticates one active command session. |
| `src/trusted-raycast-{child,compat-api,renderer,preferences}.ts` | Runs reviewed source, projects inert views, and persists validated preferences through main. |
| `src/trusted-raycast-{channel,provider,first-use,paths}.ts` | Owns the authenticated Host activation lease, explicit setup fallback, and compatibility-preserving data namespaces. |
| `src/user-raycast-{registry,git-source,source-build,install,manager,child,menu}.ts` | Pins one selected public source, gates isolated build and approval, rotates current/previous installed bytes, and runs an explicitly enabled view, no-view or menu command in an owned child. |
| `src/trusted-raycast-can-i-use-*.ts` | Owns pinned browser-data queries, exact target preferences, root/detail projections, and canonical browser actions. |
| `src/launcher-theme.ts`, `src/launcher-i18n.ts` | Projects canonical DSH appearance and English/Chinese launcher copy without creating a separate theme or locale authority. |
| `src/launcher.ts` | Implements the semantic launcher surface and keyboard behavior. |
| `src/launcher-settings.tsx` | Implements the canonical React settings section with shared `@tockteam/ui` controls. |
| `scripts/build.mjs` | Builds the renderer, preload, Tailwind CSS, and reviewed launcher assets. |

## Runtime Flow

1. Electron opens `<userData>/launcher`, validates or recovers managed artifacts and external-file transactions, and creates the finite providers.
2. The core search starts with the validated inert cached index. Startup performs a fresh provider rescan before the normal workbench startup completes.
3. `LauncherLifecycleController.sync()` applies lifecycle settings. The global shortcut is `Option+Space` on macOS and `Alt+Space` on Windows/Linux.
4. The workbench is created first. The overlay is created lazily from the shortcut or workbench title-bar button and then reused.
5. Composition is bundled into the renderer as a constant. The renderer reads sanitized surface settings and sends a bounded query/options payload over typed IPC; main uses its own persisted search settings, not renderer-selected engine authority.
6. Main combines indexed results, instant results, and the two TockTeam destinations. Empty queries publish bounded `Pinned`, `Recent`, `Commands`, and `Applications` sections. Typed queries retain the ordinary `Results` ordering except a successful calculation publishes the selected answer followed by matching files under `Calculator` and `Files`; Enter copies the answer. The calculator card labels simple arithmetic operations and spells out ordinary numeric answers beneath the displayed numbers, without changing what Enter copies. The existing bounded File Search provider supplies live matches when enabled; for calculations its filename lookup ignores math punctuation (`5+10` can find `510.svg`). Configured Simple File Search indexed matches are searched separately from ordinary results, even for symbols without punctuation (`pi` can find `pi.md` when bookmarks fill the ordinary result limit). Errors from supported providers remain visible for ordinary searches but stay hidden for calculations; tools for other operating systems do not appear in launcher warnings or Settings navigation, without changing their saved configuration. The search and publication layers are latest-request-wins.
7. `LauncherActionStore` publishes a new result-set ID and opaque action IDs for the current launcher `webContents` owner.
8. Invocation validates and consumes one action ID before dispatching the finite provider effect. Only successful default completions update the main-owned usage ranking; Electron main alone applies `hideWindowAfterInvocation`.
9. Provider invalidation, window clearing, navigation, settings changes, and teardown revoke stale actions and abort owned work.
10. On a fresh supported profile, main admits each bundled compatibility archive, runs an isolated preview, and installs/enables Translate, Kaomoji Search, and Can I Use before discovery. Admission/preview failure leaves the feature unavailable. Explicit disablement or removal remains authoritative; a same-archive refresh of host-derived code preserves enablement.
11. The selected compatibility command runs in a private child workspace. Translate uses unchanged `translate`; Kaomoji Search and Can I Use use reviewed `index`. The sandboxed launcher renders only bounded inert projections; main mediates the finite selected-text, Clipboard, Paste, browser, preference, lifecycle, and trust APIs.
12. A user-selected local bundle or pinned public GitHub source command follows separate source review, approved isolated build (with package lifecycle scripts disabled), built-digest approval, installation and enablement. Updates retain a recoverable previous version. An approved child runs only after explicit activation; this is account-level trusted execution, not an OS sandbox. Browser clients and TUI receive no such authority.
13. TockCoder or TockTutor actions focus/reuse the canonical workbench and deliver a validated route after its main-frame readiness handshake.

## Window and User Experience

`LauncherOverlayController` owns a fixed preferred `750 × 475` frameless overlay:

- placement uses the display nearest the cursor, a 16 px work-area margin, and a preferred top edge near 12% of the work area;
- macOS uses the transparent panel treatment; other platforms use the bounded frameless shell;
- shortcut registration failure leaves the accessible workbench launcher button available and reports a conflict;
- blur, Escape, and eligible completed actions hide the reusable window according to `window.hideWindowOn`;
- the default hide reasons are `blur`, `afterInvocation`, and `escapePressed`.

The renderer provides:

- one semantic search combobox and grouped `Pinned`, `Recent`, `Commands`, and `Applications` options for an empty query, with typed `Results` except when a calculation shows `Calculator` and optional `Files` groups;
- Enter, arrows, Home/End, Ctrl/Cmd+number, Ctrl/Cmd+K, Ctrl/Cmd+F, Ctrl/Cmd+Delete, history, and layered Escape behavior;
- keyboard-navigable additional-action, file-search, and network-tool menus; a root capture guard preserves IME composition defaults before any nested keyboard handler;
- reopening after hiding disposes the revoked trusted-command view and returns to fresh root results rather than resuming a dead child;
- finite Base64, Rowland, UUID, file-search, and network tools;
- a `Rescan extensions` command, Ctrl/Cmd+, settings shortcut, and grouped primary/additional footer actions;
- native buttons, listbox/menu/dialog semantics, live status, focus restoration, visible focus, and reduced-motion behavior;
- semantic DSH color tokens, Tailwind v4, shared `@tockteam/ui` React controls, and Lucide icons.

Returning from File Search, Web Search or DeepL to Results removes the tool. A pending tool action, search response, initial focus callback or input debounce must not send another search or restore tool focus after that removal. Searches replace the owner's action set, so a closed tool must leave the visible Results search in control.

The settings shortcut opens the canonical workbench settings page. There is no second settings application or renderer-owned persistence authority. Active text drafts survive background snapshot refreshes; committed drafts reconcile with the accepted main-owned snapshot, including normalized currency lists and JSON formatting, without clearing newer edits. Rejected drafts stay editable after blur, and invalid structured values receive visible and announced field errors.

## Provider Composition

`LAUNCHER_COMPOSITION` contains 24 Ueli-compatible extension IDs implemented as TockTeam adapters:

| Family | Extensions | Behavior |
| --- | --- | --- |
| Local transformations | Base64 Conversion, Calculator, Color Converter, Password Generator, Quick Formatter, Rowland Text Editor, UUID / GUID Generator | Pure transformations; copy effects remain main-owned. Calculator validates normalized mathjs syntax against finite node/function sets before evaluation, rejecting assignments, indirect/evaluator calls, and collection algebra; bounded collections are display-only, and allocation limits account for outer arrays even when an inner dimension is zero. Ranges validate parsed numeric endpoints and count the inclusive, tolerance-aware progression before evaluation, rejecting non-advancing floating-point steps and more than 10,000 items. Decimal-place precision applies to signed values and full scientific-notation values, including unit magnitudes, before display and copying. |
| Discovery | Application Search, Browser Bookmarks, JetBrains Toolbox, Visual Studio Code | Bounded platform scans, identity capture, SQLite workers, packaged/native icons, and immediate action revalidation. |
| File search | File Search, Simple File Search | macOS `mdfind`, an allowlisted Windows Everything executable, and home-contained bounded directory scans. |
| Network | Currency Conversion, Custom Web Search, DeepL Translator, Web Search | Fixed provider requests, browser search actions, bounded bodies/responses, cancellation, deadlines, and main-owned secrets. |
| Operating system | Appearance Switcher, System Commands, System Settings, Ueli Commands, Windows Control Panel | Finite catalogs and trusted platform adapters; destructive and quit actions require confirmation. |
| Terminal | Terminal Launcher | A finite macOS/Windows terminal catalog with confirmation and trusted executables. |
| Workflow | Workflow | Ordered Open File, Open URL, Open Terminal, and Execute Command actions with bounded validation and audit metadata. |

Quick Formatter's deep XML mode decodes decimal and hexadecimal numeric references as full Unicode code points. Supplementary characters (including emoji and CJK extension characters) stay intact in both the displayed and copied result; out-of-range references leave the input unchanged instead of wrapping into another character or NUL.

### Bundled Trusted Compatibility Features

The distribution contains three reviewed Raycast compatibility artifacts. Google Translate is `plugins/trusted-raycast/vendor/google-translate.tar`, SHA-256 `7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac`; Kaomoji Search and Can I Use have their exact pins in `src/trusted-raycast-descriptors.ts`. Each preserves its reviewed source and dependency closure, and each is admitted before it can run.

These trusted children are not OS sandboxes. They have the launching account's filesystem, network, and process authority. The security boundary is instead finite admission and ownership: exact archive and derived-file hashes, isolated preview, journaled current/previous rotation, recovery, authenticated owner/session/generation/revision IPC, bounded messages, main-owned native effects, private process-group cleanup, and renderers that receive no extension functions, HTML, React, Node, or generic RPC. New bytes require a new reviewed TockTeam build. Bundled features install and enable automatically after that release-time review; user disablement remains persistent, and selected text never falls back to Clipboard.

Bundled preview approval binds the complete verified build identity, including the derived child and resolver, rather than the archive digest alone. Changes during preview reject the result; changes after preview revoke its approval and require a fresh preview. Older staged receipts without that identity remain unapproved until previewed again. Applying an update also rejects any pending recovery before writing a rotation journal or removing previous bytes. Restaging or previewing cannot discard the recovery decision; explicit recovery preserves the approved previous version before a later update can proceed.

Translate resolves Google's fixed origin through Electron main's system proxy settings on each command launch. An explicit extension proxy takes precedence; HTTP/HTTPS proxies and direct connections are supported, while unsupported proxy rules fail without silently bypassing them. The first-party network adapter applies the same route to the unchanged source's token lookup and translation requests, with a 10-second deadline covering each request and response body. Proxy configuration stays in the trusted child, not renderer projections or persisted preference defaults.

Compatibility extends only to these exact artifacts and their reviewed API subsets:

| Extension | Command | Finite Feature Scope |
| --- | --- | --- |
| Google Translate | `translate` | Translation, selected-text input, validated language preferences, Clipboard/Paste, browser opening, and reviewed speech behavior. |
| Kaomoji Search | `index` | Fixed 1,822-record dataset, List/Grid preferences, at most 64 projected items and four actions per item. |
| Can I Use | `index` | Pinned 581-feature dataset, at most 64 root rows, one detail level, exact browser-target unions, and canonical feature links. Automatic selectors such as `defaults` and workspace configuration are unsupported. |

Compatibility NDJSON limits apply to each complete frame and the unfinished remainder, not the aggregate pipe chunk. Child input permits 128 KiB per frame so a validated 16 KiB string still fits after JSON escaping; child output remains capped at 1 MiB per frame. Coalesced messages do not consume one another's allowance. Can I Use search additionally accepts at most 256 Unicode scalars, 1,024 UTF-8 bytes and 32 space-separated words, with no control characters. Invalid queries are rejected before revoking command handles, allowing correction without reopening the command.

Both compatibility child renderers move existing keyed rows and groups when React reorders them; placement must not append a second copy. Reordering, insertion and deletion publish exactly the current rows, with actions still bound to their matching row. The SubmitForm marker used for selected-extension date validation is emitted only by that child; bundled Kaomoji preference forms retain their original allowlisted action shape.

Production compatibility invocation is currently macOS-only; the runtime depends on POSIX extraction and reviewed native/process cleanup. The catalog can still project installed/enabled commands on another platform, so a displayed row is not proof of runtime availability. Packaging bytes for Windows/Linux is not proof of runtime support. There is no Raycast Store installer, automatic package/build execution, universal API loader, per-extension Cordis plugin, or Web/TUI mounting. The separately approved public-source build downloads npm dependencies in an isolated workspace with lifecycle scripts disabled. A selected menu command additionally requires explicit activation after enablement; Desktop Main owns its separate menu-bar icon, inert native presentation and teardown. The archived Color Picker `menu-bar` command at `1063bfaa34be81528c4e397c91b57c42ec370d79` rendered Favorites/Recent Colors and fixture-only copies; its native system picker is disabled. The guarded Desktop activation/disable path passed, but native menu visual/click parity, dependency-license audit and installed-release behavior remain unverified. See `.beads/reports/2026-09-29-raycast-color-picker-menu.md`.

One Desktop-only `@tockteam/trusted-raycast` Cordis plugin holds a bearer-authenticated loopback activation stream. Its disconnect removes discovery authority and closes the active child. This is a lifecycle lease, not generic RPC or another composition system; generated endpoint/token values stay Host/main-owned.

The activation listener owns its startup as well as its live stream. Stopping it while the loopback socket binds rejects the pending startup, so Desktop shutdown can finish waiting for runtime startup. A canceled startup cannot publish an endpoint or stop a replacement listener; error cleanup applies only to its captured server.

User-selected command teardown revokes input immediately and retains the child PID and runtime workspace until its entire owned process group has stopped and workspace cleanup succeeds. A failed stop remains retryable through the same owner or application shutdown; another command cannot start while cleanup is pending. Dismissing an active menu command still preserves its explicitly activated lifetime.

Approved selected view/no-view commands support `updateCommandMetadata({ subtitle })` for their own subtitle. Empty objects or an undefined subtitle make no change, an empty string remains a custom value, and null restores the manifest subtitle. The required metadata object accepts no namespace or executable authority. Main binds the bounded update to the current approved/enabled extension, command, digest and session; private acknowledgements reflect actual storage outcomes. A separate command-owned state namespace preserves manifests and SDK LocalStorage/Cache bytes, survives updates/recovery, and is removed on explicit uninstall. The inert management caption updates without replacing drafts or stealing focus; repeated no-view startup updates and fast terminal success/failure messages retain their ownership and ordering. Current evidence covers first-party selected Main/preload/IPC/child/renderer paths across all eight palettes, not root-search publication, generic menu/background metadata, `launchCommand`, full Desktop/installed composition or third-party compatibility. See `.beads/reports/2026-10-17-raycast-command-metadata.md`.

Approved user-selected commands can use `launchCommand` to start a built sibling from the same approved extension, with declared arguments, context and fallback text. Desktop validates the target before retiring a source, keeps at most two user-installed command slots including startup/retirement, and bounds only still-pending startup handoffs rather than the history of completed switches. A foreground replacement gets the actual target session, mode and subtitle; its caller may be retired instead of receiving a fabricated receipt. Explicit background no-view work can acknowledge its real start while the source remains visible. Native/read policy is captured per runtime; an unrelated active menu cannot keep a retired foreground owner authorized. Required primary inputs remain separately labeled and editable, while passwords clear on handoff. Disable, recovery, removal, owner loss and shutdown drain the owned lanes. This does not change the saved primary, storage or approval. Current evidence covers real first-party children through selected production Main/preload/IPC/guard/renderer paths across eight palettes, not multiple installed identities, inter-extension permission/resolution, generic menu refresh, full Desktop/installed composition, native effects or third-party compatibility. See `.beads/reports/2026-10-17-raycast-command-owner.md`.

Desktop Main now connects the catalog to the existing command owner, exact namespace resolver and fresh **Launch Another Extension** confirmation with **Allow Once** / **Cancel**, defaulting to cancellation. Each slot and production Manager factory captures its actual install, so an external target's subsequent sibling launch, metadata and private state cannot fall back to the selected primary. Source/target checks occur before handoff commitment and again after held approval; owner loss, cancellation or the existing ten-second SDK deadline rejects late grants. Permission text excludes launch arguments/context, session IDs and storage paths. First-party real-child and selected-Main tests cover the routing and controlled permission responses; actual native-alert dismissal and rendered end-user dispatch remain unverified. This semantic SDK permission is not an OS sandbox. See `.beads/reports/2026-10-18-raycast-cross-extension-launches.md` and `.beads/reports/2026-10-18-raycast-installation-desktop.md`.

Host-only `UserRaycastInstall.inventory()` reads every declared command from the authenticated current bundle without importing code, creating state or enabling anything. It preserves the saved primary and exact owner-or-author namespace; disabled approved commands remain visible. Built command launch metadata is immutable and bounded, while unbuilt/unsupported declarations and unreadable private metadata have explicit separate reasons. A private metadata-directory fault makes affected commands unavailable without hiding valid installations or blocking explicit management of another installation. This is not a compatibility badge, renderer capability or cross-extension permission. Existing current/previous, state, support and cache paths remain unchanged. See `.beads/reports/2026-10-18-raycast-installed-command-inventory.md`.

`UserRaycastInstallCatalog` preserves independent installation custody over existing installers, and Main now routes local-folder/public-source preparation and approval through it. Legacy current/previous/private/support/cache data stays at its unsuffixed root; exact extension/creator namespaces receive separate owned folders. Preparation preserves selection, approval is digest-bound and disabled, and **Installed Extension** requires an explicit **Select Extension** action that neither enables nor executes code. Opaque ID/digest-bound selection and management validate before draining owned commands/menus/background work and recheck afterward; failed cleanup blocks switching/removal. Recovery authenticates the previous namespace before consuming current bytes. A failed reply refreshes actual selection: unchanged selection keeps drafts, while a published change retires the old view and rejects late frames. Catalog read/selection/mutation errors omit private diagnostics. The bounded catalog still refuses ambiguous/overlapping ownership, preserves loose files and retries interrupted publication without rotating the genuine previous version again. Source/integration checks and independent source review pass, but the guarded Electron launch was refused because no secondary display was available. New screenshots, all-palette rendered checks, native/full Desktop/installed and human acceptance remain open; large-roster responsiveness is not established. See `.beads/reports/2026-10-18-raycast-installation-catalog.md` and `.beads/reports/2026-10-18-raycast-installation-desktop.md`.

Ordinary Desktop search now offers enabled approved installed commands across independent installations, with declared text/password/dropdown inputs before launch. It rechecks the current action lease, installation, digest and command without changing the management selection. Inputs stay outside action records and index persistence; failed submissions retain current drafts, while successful starts and selection/close changes clear passwords. Direct views use command presentation; no-view commands keep search visible and use the existing Toast renderer. Explicit menu starts use the existing saved-open queue and state that their inputs, including passwords, are saved. Waiting ownerless menu starts are cancelled before saving or importing. Discovery yields between admitted installations; historical 64×4 MiB measurements improved event-loop responsiveness. A later 65-installation near-capacity current/previous byte-roster probe observed synchronous Settings-state gaps of 1.93–1.98 seconds. The authenticated Settings read now yields per installation and cancels retired owners/documents, including responses delayed by search refresh; same-tool source measurements observed gaps of 40.6–64.2 ms, with total reads still taking 2.34–2.69 seconds. Other synchronous catalog consumers and maximum functional/private metadata, directory bounds, cold filesystems and actual Desktop responsiveness remain unverified. See `.beads/reports/2026-10-19-raycast-settings-responsiveness.md` and its preserved baseline `.beads/reports/2026-10-19-raycast-roster-responsiveness.md`. Command-owned preferences opening now also yields across the roster, with admission reserved before its first pause and revocation checked between installations. Same-tool 65-installation source measurements reduced the largest gap from 1555.2 ms to 100.5 ms; median preparation remains about 1.54 seconds, with no throughput or pause-free Desktop claim. Main menu refresh remains synchronous. See `.beads/reports/2026-10-19-raycast-preferences-responsiveness.md`. A later source-only baseline measured empty-menu restoration and extracted Main refresh setup separately: largest gaps 1918.0 ms and 1914.1 ms over the same 65-installation near-capacity view-only roster. Both were confirmed P2 findings at that baseline; no active-menu/native behavior was measured. The later absence-only fix reduced those individual-path gaps to 62.5 ms and 59.0 ms when the entire state directory is absent. Existing or uncertain state retains full authentication and the original scan; active64, combined Main-call and actual Desktop responsiveness remain unverified. See `.beads/reports/2026-10-19-raycast-menu-state-absence.md` and its preserved baseline `.beads/reports/2026-10-19-raycast-menu-roster-baseline.md`. Source/DOM/real first-party child launch evidence is recorded in `.beads/reports/2026-10-19-raycast-root-search.md`; actual guarded Desktop/native/installed/human acceptance remains open.

At checkpoint 947c188c, the full 37-group source inventory recorded 11 confirmed implementation gaps, separately from actual native/installed verification: helper modes, public-source assets/outputs, paste/selection, general provider PKCE, automatic no-view refresh, native live menu rows, general remote/Finder images, date expressions/presets, form traversal, searchable actions and environment text size. It checked 370 saved source pins and 87 prior literal evidence links. Subsequent reports below address the traversal, text-size and regular-helper-mode omissions at finite source scope. The inventory is historical source evidence, not a current full behavioral or release acceptance audit; final command/native/Desktop/installed/human gates remain open. See `.beads/reports/2026-10-19-raycast-full-source-inventory.md`.

The real-Node command runner now has first-party characterization for file/HTTP/TCP byte round trips, stream/error/abort closure, WebAssembly computation and an incremental-stdin descendant stopped by normal Manager cleanup. Parent initial2 and independent2 pass with explicit exit0; related37/37 and direct compiler0 are recorded with the broader missing PTY exit receipt stated explicitly. This test-only proof does not establish WebSocket/TLS/dgram, large/long-running workloads, real extensions or installed acceptance. See `.beads/reports/2026-10-19-raycast-node-runtime.md`.

Form keyboard navigation now follows current displayed rows, clamps primary Up/Down and wraps Tab/Shift+Tab while preserving tag-removal/choice controls and multiple footer actions. Open choice lists retain their keys, Shift+Tab closes their query, and Form-only keyCode229 guards leave final composition input alone. Final199/compiler0 and independent80 plus final10 establish source/DOM scope; exact field-only footer behavior and full keyboard/action-panel/native/accessibility/installed/human proof remain open. First-field entry focus has subsequent source/DOM proof recorded below. See `.beads/reports/2026-10-19-raycast-form-navigation.md`. The installed app is unchanged; restart Electron after a later verified build/install.

Default Form entry now focuses the first available current control after explicit requests, including initially empty and replacement forms. One pending bit per existing form prevents ordinary patches from stealing focus; current displayed shell/field order is shared with navigation. Final208/compiler0 and independent97 establish source/DOM scope only. Full activation/horizontal keys, searchable actions, window-resume focus and actual guarded/native/installed/human acceptance remain open. See `.beads/reports/2026-10-19-raycast-form-entry-focus.md`. The installed app is unchanged; restart Electron after a later verified build/install.

Form Return/keypad Enter now toggles a focused checkbox through its existing native click/change path. Held Enter cannot resubmit after an outcome or reopen closed choices; repeated native-button defaults are cancelled, while textarea plain Enter remains native. Form composition, prevented and AltGraph keys bypass submission. Six public RED/GREEN steps, final217/compiler0 and independent63 prove source/DOM scope. Actual checkbox Space/file-button default execution and guarded/native/installed/human gates remain open, as do horizontal choices/chips, searchable actions and window-resume focus. See `.beads/reports/2026-10-19-raycast-form-activation.md`. The installed app is unchanged; restart Electron after a later verified build/install.

Selected commands now expose environment.textSize as an immutable medium snapshot before import, matching TockLauncher's fixed normal logical text level. Explicit providers accept only medium/large own data; missing legacy values remain unsupported. No text-size preference, Main provider or environment variable was added, and this does not establish pixel equivalence or OS accessibility scaling. Public3RED/GREEN, parent84 passed/9 skipped/compiler0 and independent47 establish source/API/first-party-child scope. Full environment, guarded/native/installed/real-command/human acceptance remains open. See `.beads/reports/2026-10-19-raycast-text-size.md`. The installed app is unchanged; restart Electron after a later verified build/install.

Approved helper programs now keep their permission to run through public-source intake, private source copies, reviewed transfer, approval, reopening, recovery and launch. Changing that permission invalidates approval; ordinary-file digests remain unchanged. Copies use checked directory and file descriptors; failed copies preserve the prior review and destinations created or replaced by another writer. A first-party helper passed Unicode, exit-status and cancellation checks. Broader tests passed 200/200, independent tests passed 55/55, and typechecking passed. That permission checkpoint did not yet cover complete build outputs; the source-build checkpoint below adds their finite source/first-party proof. See `.beads/reports/2026-10-19-raycast-helper-modes.md`. The installed app is unchanged; restart Electron after a later verified build/install.

Public-source command builds now invoke the source-lock-installed Raycast CLI with an explicit fresh private output folder, retaining every declared command JS and admitted raw/generated helper asset through separate built review, approval and runtime snapshot. Source bytes remain unchanged, unsupported tools/AI providers are omitted from the private supported build, CommonJS output drops source module interpretation, and lifecycle scripts stay disabled. Bounded no-follow output admission rejects missing/changed/linked/privileged/oversized output; failed or cancelled builds preserve current/previous/private data and wait for owned process-group cleanup. A first-party generated executable helper passed Unicode/stdin through the real selected child. Parent225/independent101/compiler0 establish this finite source path. The artifact bound does not cap transient build disk, and actual SDK/native compiler/helpers, guarded Desktop, installed, real-command and human acceptance remain open. See `.beads/reports/2026-10-19-raycast-source-outputs.md`. The installed app is unchanged; restart Electron after a later verified build/install.

An installed view or no-view command's action menu offers **Add to Fallbacks** while capacity remains. Chosen commands appear below nonblank search under **Use Search Text With**, in a user-controlled order; **Remove From Fallbacks**, **Move Fallback Up**, and **Move Fallback Down** manage that list. Up to 32 opaque installation/command selectors live in the existing launcher settings, separately from favorites and execution approval. Unavailable, disabled, removed or imported menu choices remain removable and cannot run as fallbacks. Menus cannot be added because their saved activation would persist private search text. The selected fallback receives the original query as transient `fallbackText` alongside declared argument values. Fallback actions do not add that query to search history. List/Grid views start with that search text and deliver it once to a current root search handler when it mounts; navigation preserves the root query, and clearing it prevents stale reseeding. This is an independent implementation, with no invented manifest fallback flag, new runtime or permission grant. Source, DOM, controlled Main and first-party child checks are recorded in `.beads/reports/2026-10-19-raycast-command-fallbacks.md`; they do not establish actual Desktop/native/installed or human acceptance.

Desktop source now accepts independent `tockteam://extensions/<owner>/<extension>/<command>` links with percent-encoded `arguments` JSON, `fallbackText` and `launchType` (`userInitiated` or `background`). Parsing captures bounded immutable values; an exact creator/extension namespace wins, and a bare extension fallback requires a unique current identity, counting disabled and unapproved installs. Unreadable or unprovable identities refuse resolution. Current approval, enablement, digest and declared inputs are checked before handoff and after waits. Links reuse the existing command owner without selecting a management installation or changing its saved primary. They cannot install, approve or enable an extension, and no Raycast scheme is registered.

Startup, URL and second-instance intake use a separate Main buffer of up to 16 requests; malformed or excess owned links become a bounded generic failure rather than workspace paths or TockTutor requests. Views normalize to `userInitiated`; only no-view background commands keep the current screen and focus. Failures from a background request use a generic silent notification. Foreground starts prepare and show the existing launcher. Menu links require **Start Menu and Save Inputs** / **Cancel**, defaulting to cancellation and explaining that arguments, fallback text and passwords persist. Exact window/document ownership, shutdown and saved-menu admission retain their existing cancellation and cleanup boundaries. The source includes packaged-macOS protocol metadata, but actual URL registration, notifications/dialogs, Desktop focus behavior, screenshots, installed and human acceptance remain unverified. See `.beads/reports/2026-10-19-raycast-command-links.md`. The installed app is unchanged; restart Electron only after a later verified build/install.

The Mac package declares both `tocktutor` and `tockteam` as Viewer schemes. The static release check validates the effective Mac declarations and keeps shared/Linux/Windows declarations limited to the existing `tocktutor` scheme. It also requires both Main registration paths without widening the common-platform contract. This repairs the earlier missing TockTutor Mac declaration but does not prove built plist contents or OS registration. See `.beads/reports/2026-10-19-raycast-command-link-packaging.md`. The approved plan's draft preservation concerns live field editing; Raycast's separate across-launch `enableDrafts` / `draftValues` feature remains unsupported and outside the pinned documented baseline, as recorded in `.beads/reports/2026-10-19-raycast-draft-scope.md`.

The generic `MenuBarExtra` API/transport foundation now carries bounded sections, submenus, separators, primitive title/subtitle/tooltip/loading data, serialized shortcuts and alternate metadata. Current menu-item handles receive exact left/right click events; static/caller-forged, stale, busy or cross-session actions are refused, while legacy Color Picker clicks retain their default-left behavior. At that API/transport checkpoint, Main still permitted only the saved-color projection; it did not establish native generic menu behavior. See `.beads/reports/2026-10-18-raycast-generic-menu-transport.md`.

The owner subsequently approved extra Mac-specific menu code. Main now wires generic explicitly activated menus to an original in-process Node-API/AppKit bridge using public `NSStatusItem`/`NSMenuItem` controls, including Option-alternate flags, native shortcut data and typed current-action callbacks. It creates no separate app/runtime, private Electron bridge, global input observer or new dependency. Named symbols are allowlisted and the original Color Picker restrictions remain intact. Null removal revokes callbacks before native closure; scoped native and child cleanup must both succeed before command custody is released. Isolated universal compilation, actual plain-Node construction refusal, real-child selected-Main/fake-native checks, typecheck and independent source review pass. This is source acceptance only: no actual native menu or screenshot was produced. Electron/signed-package loading, Option and special-key matching, real clicks/tracking/accessibility, complex icons, saved activation, queued action/background-refresh/deadline policy and full Desktop/installed/human acceptance remain open. Restart Electron only after a later approved build/install; the installed app has not changed. See `.beads/reports/2026-10-18-raycast-mac-menu.md`.

The subsequent accepted-action source slice admits up to 32 current generic-menu clicks and runs them in order, including clicks after reopening while an earlier action is pending. Each callback retains its original render revision and closure, independently awaits its native result, and receives native authority only in its own action slot. Ordered private render acknowledgements bound and release older callback maps without retargeting in-flight clicks. A full queue disables actions until capacity returns; null rendering removes the native item while accepted work settles, and Disable stops the running and queued child work. Its real first-party selected-Main/fake-native checks, crossed-render pipe proof, 33-render reclamation check, broader source regressions, typecheck and independent review passed at that checkpoint. See `.beads/reports/2026-10-18-raycast-menu-action-queue.md`.

Menu loading and closed-menu actions now have 60-second source-wired deadlines. A settled open menu is exempt; closure reapplies its running action's original deadline. Repeated renders and queued clicks do not renew that work, and retirement clears the timers. The deadline checkpoint used ABI 2 with one independent coalesced tracking slot beside the 32-click queue; Main authenticates tracking by native-handle/session ownership. The legacy saved-color path forwards public Electron Menu open/close events while preserving its unsupported-picker restrictions. Focused real first-party child, selected-Main/fake-native, universal compile and type checks passed at that checkpoint. Those checks did not prove actual native tracking/Electron loading, saved activation, idle runtime release/fresh callbacks, automatic refresh or installed acceptance. See `.beads/reports/2026-10-18-raycast-menu-deadlines.md`.

Explicit Desktop menu activation now saves command-owned normalized inputs and the last settled primitive button in a bounded private state file. Discovery, approval, enablement, cold reads and SDK menu launches do not create that activation or start background code. Loading preserves the prior button; null hides it while retaining activation. Exact owner/session custody is rechecked after presentation, and current/previous digest records preserve recovery without crossing extension roots. Disabled/mismatched records stay inert; explicit uninstall removes them with owned extension state. Row-only/loading frames perform no bundle scan, while a changed settled button uses one admitted snapshot. Source/real first-party selected-Main and persistence checks passed at that checkpoint; they did not prove native cold restoration or the remaining lifecycle/installed gates. See `.beads/reports/2026-10-18-raycast-menu-state.md`.

Generic activated menu buttons now have an inert production startup/management restoration path over the existing independent catalog and saved command records. Each button retains its installation/command/digest, and an owned native opening rechecks the exact saved launch before using the existing sole Manager. Repeated opening notifications coalesce; stale native handles cannot launch code, and cold handles participate in retryable all-handle teardown. The initial disabled loading row has explicit Host-only placeholder provenance; ordinary disabled/busy rows cannot borrow it. The private bridge now uses ABI 3. Source/real first-party selected-Main/fake-native checks, universal compile, typecheck and independent review pass. That restoration checkpoint did not prove actual AppKit sizing/tracking/click/accessibility, Electron/package behavior, Color Picker cold restoration, idle release/reopening, cached semantic row callbacks, cross-menu queue, refresh/backoff, larger-roster responsiveness or full Desktop/installed/human acceptance. See `.beads/reports/2026-10-18-raycast-menu-restoration.md`.

Explicitly activated generic menus now have a source-wired 100 ms quiet release/reopen cycle through the existing Lifetime, CommandOwner and Manager. Open/loading/action work and pending Host reads block release. The native button stays inert while full process/workspace/native suspension and slot cleanup finish; only then can an owned opening reauthenticate its exact saved launch into a fresh session. Disable/shutdown cancel pending openings. Retiring session identity remains available for cleanup retry and is cleared on fresh admission so old closes cannot affect a new session. Source/real first-party Main/fake-native/timer checks, typecheck and independent review pass; actual AppKit tracking and Electron/package behavior remain unverified. Rows become a loading placeholder between runs: prepared semantic matching, cross-menu queue, refresh/backoff, SDK-launched-menu/Color Picker lifecycle parity and full Desktop/installed/human acceptance remain open. See `.beads/reports/2026-10-18-raycast-menu-idle.md`.

Saved native openings now enter a bounded 64-request FIFO in the existing CommandOwner, immediately even when the same menu is still retiring. The retiring transient slot gates actual execution on full cleanup; later requests cannot overtake an earlier reopen. Exact saved launch identity is captured and rechecked before execution, waiting closures/Disable/shutdown cancel requests, and cleanup failures retain custody and refuse queued work. An exact already-starting manual target reuses its Manager and original owner. Typed Host cancellation stays quiet for both immediate throws and promise rejections while real failures remain retryable. Source/real first-party Main/fake-native checks, typecheck and independent review pass. This checkpoint covers saved native openings; prepared semantic rows/live reconciliation, refresh/backoff, general manual/root-search dispatch, SDK/Color Picker parity and actual AppKit/Electron/package/installed/human acceptance remain open. Restart Electron after the appropriately verified updated build/install; the installed app has not changed. See `.beads/reports/2026-10-18-raycast-menu-open-queue.md`.

Explicit generic idle releases now retain primitive native row appearance under a fresh Host generation. A prepared click waits for the existing Owner queue/full cleanup and binds only to a fresh unambiguous callback with the same section/submenu path, label, normalized shortcut and alternate-primary identity. Ordinary native dismissal preserves accepted work; full handle closure/null cancel it. Changed or ambiguous rows dispatch nothing and project a disabled Reopen the Menu hint whose pending state survives closure until a later opening can show it. The bridge only updates tracked availability for identical generation and rows; unchanged wire publications coalesce. ABI 3 is unchanged. Source/real first-party Main/fake-native checks, isolated universal compile/plain-Node refusal, typecheck and independent review pass. This is in-memory preparation between runtime runs; app restart still uses Loading when no prepared rows exist. General immediate native reconciliation/icons, refresh/backoff, SDK/Color Picker parity and actual AppKit/Electron/package/installed/human acceptance remain open. See `.beads/reports/2026-10-18-raycast-menu-prepared-rows.md`.

Explicitly activated generic menus with an authenticated `s`/`m`/`h`/`d` interval now share one Desktop refresh timer and the existing Owner lane. Menus clamp to ten seconds; invalid or absent intervals never schedule code. Saved activation inputs remain separate from background runtime props, so opening adopts the same child without changing its original launch type. Explicit opens take priority, foreground work delays refresh, a later manual run consumes a waiting tick, and late wake-ups coalesce missed periods. Bounded Host-owned last-run/failure history survives cold reads, with deterministic phase and exponential retry delay up to a day. Null retains its schedule; management/shutdown cancel timer, queue and active work before changing custody. One unreadable installation is skipped without stopping healthy schedules. Unopened automatic runs cannot forward notifications or launch foreground commands through SDK handoff. Source/selected production Main/real first-party child/fake-native/mock-clock checks, typecheck and independent review pass. No-view opt-in/settings UI, SDK/Color Picker lifecycle parity, full interactive feedback/provider flows, native live reconciliation/icons and actual AppKit/Electron/package/installed/human acceptance remain open. Restart Electron after the appropriately verified updated build/install; the installed app has not changed. See `.beads/reports/2026-10-18-raycast-menu-refresh.md`.

Module and initial React feedback now waits in a bounded child queue for the actual first ready projection, preserving order without relaxing Host identity/revision guards. The queue admits at most 32 validated primitive snapshots and 64 KiB of encoded JSON; the tested failed module/render startup publishes no queued Toast. An inert kind distinguishes Toast and HUD: ordinary menu Toasts, background no-view feedback and unopened automatic menu feedback remain suppressed. Suppressed messages do not renew menu idle time, so repeated hidden feedback cannot hold a settled refresh lane. This is source/real first-party child transport and policy evidence. Full feedback lifecycle remains incomplete; current Toast progress follows below. See `.beads/reports/2026-10-18-raycast-startup-feedback.md`.

The shared API now returns a real owned Toast handle with exact public uppercase styles and legacy aliases, validated mutable snapshots and show/hide methods. User children retain callbacks behind bounded inert Toast IDs/versions; Host admission and ordered acknowledgements preserve an already accepted callback across crossed updates/renders without granting a replacement action's native slot. The launcher component presents literal title/message/status and keyboard-accessible actions, preserving button focus and native text editing; hide/retirement revoke controls. API/transport is saved in `56e7eb48`, view progress in `90915ed1`. See `.beads/reports/2026-10-18-raycast-toast-handles.md`.

Completed user-initiated no-view commands retain actionable Toast callbacks separately from their original run result (`95cb42d7`); Host retirement revokes controls and restores that result (`4252e10b`). A no-view default can also await a Toast callback before returning (`bf4a95b0`), and a run result preserves an already pending Toast control (`8702cfde`). The fixed 30-second post-run interaction window is a TockTeam resource policy, not an SDK-specified duration. Updates and completed callbacks cannot renew it; accepted work survives its expiry within its own action bound. See `.beads/reports/2026-10-18-raycast-toast-completion.md` and `.beads/reports/2026-10-18-raycast-toast-running.md`.

Toast replies now remain independent of a waiting view action, field callback or another Toast callback (`126872ab`). The existing child and Host admit at most 32 concurrent Toast callbacks, one per Toast ID, while preserving the primary action/default/field lane. Each callback retains its own original native-effect context and a fixed 60-second TockTeam resource deadline from admission. The launcher keeps pending state per Toast and sends replies without waiting on the field queue; a Toast result cannot release an unrelated view action. Hidden accepted callbacks still consume their slots, stale cleared timers cannot affect replacement work, and expired no-view feedback retires only after all accepted callbacks finish. Already-issued native requests keep their actor alive through reply or the existing native timeout (`6100dccf`); validated late replies to timed-out requests are discarded without settling another request or granting new effects. Original SDK Promise rejection/catch behavior remains unchanged. See `.beads/reports/2026-10-18-raycast-toast-independent.md`.

Post-ready `showToast()`, `Toast.show()` and `Toast.hide()` now await their exact launcher DOM application receipt (`16344aeb`, `8c95a072`). The existing event IPC carries the captured session, screen revision, Toast version and operation; later screens cannot retarget it. Host acknowledges results in admission order, bounds outstanding receipts to 32 and gives each visible operation a fixed 10-second TockTeam resource deadline. Pending receipts retain otherwise completed no-view work; close clears their ownership and timers. Discarded or timed-out application explicitly reports an error and revokes the session, including updates made through void property setters. Menu/background/headless suppression completes without pretending a renderer applied the message. Pre-ready calls deliberately complete at bounded queue admission so top-level startup awaits can finish; internal receipts remain tracked, and failed imports/renders still publish no queued feedback. An applied receipt proves DOM state, not painted pixels. Capacity and closed-session coverage is saved in `9e923824`. Current dismissal progress follows below. See `.beads/reports/2026-10-18-raycast-toast-presentation.md`.

The launcher now has a separate Dismiss Notification control (`e5540462`, `3a04fabe`). Exact child confirmation updates the original Toast handle and removes only its matching presentation; a crossed update wins over an older dismissal. The control invokes no extension callback or native effect, restores command focus when needed, and cannot revive detached or retired controls. Host bounds pending confirmations to 32 with fixed 10-second TockTeam resource deadlines, keeps accepted callbacks through removal and clears all pending work on close. Any visible foreground no-view Toast now retains its owner inside the existing nonrenewable 30-second feedback window (`b6d02874`), including a passive row after its last callback is removed. Broader verification exposed a pre-ready failed-render race: a queued commit could follow the error with ready and feedback. The child now fences readiness and clears/rejects feedback after pre-ready failure (`13727ecb`), with a delayed-error-delivery regression independent of fast Host teardown. Current reading-window progress follows below. See `.beads/reports/2026-10-18-raycast-toast-dismissal.md`.

Finished Toasts now request the same exact child-confirmed dismissal after five seconds of active reading time (`23ad7a2f`). This is a TockTeam interaction policy, not an SDK literal duration. Hover, focus inside the row, accepted pending callbacks, inactive ownership and hidden documents pause the remaining time; fresh content/version resets it without renewing Host or callback resource deadlines. Animated feedback keeps Working text and a reduced-motion-gated decorative ring with no reading timer; a terminal update starts a fresh window. The production Tailwind scan explicitly includes the helper. The strict Host-only feedback cutoff removes rows/timers immediately while preserving accepted callback outcomes and the original run result. Stale timers and late failures cannot affect a replacement session; disposal releases the document listener. The Toast task remains open for guarded browser/native/installed/human acceptance; HUD/options/owned completion and confirmation dialogs remain parent work. See `.beads/reports/2026-10-18-raycast-toast-expiry.md`.

HUD API/transport progress now validates exact `PopToRootType` and close options, preserves literal bounded title text and awaits a captured provider without succeeding for a replacement compatibility owner (`9249278e`). Ready user children use the existing private read/result/cancel pipe and a finite Host HUD adapter (`6ba53ec1`), with eight pending/live/failed-cleanup slots and fixed 10-second TockTeam presentation bounds. Only an owned presenter handle can confirm display; its closed lifetime retains completed no-view ownership inside the existing fixed feedback window. Startup still resolves bounded queue admission and later tracks internal presentation; suppression does not acquire menu activity. Child and HUD teardown are attempted independently, failed cleanup retains custody, late handles need confirmed cleanup, and a native action keeps its original allowance. Explicit success/failure now distinguishes a rejection with undefined, late-close failures require retry, and a lone child-stop error keeps its existing public error (`e6aab774`). Source fixtures use explicit inert presenters (`9def9181`), not a production fallback. Overlapping expiry and teardown share one close attempt while a failed attempt remains explicitly retryable (`1203aae4`). At that checkpoint Desktop Main still needed the centered pill presenter, owner hiding and actual root/close-option application; current integration follows below. Task `tockteam-qwzg.8.2.14` remains open for full HUD acceptance. A missing presenter rejects explicitly. Actual rendered/native/installed/human gates and session-preserving confirmation dialogs also remain required. See `.beads/reports/2026-10-18-raycast-hud-ownership.md`.

Production Main now wires the owned passive HUD presenter (`2ebedcc9`). It captures the exact launcher frame/display, loads a scriptless isolated centered pill in current launcher colors, shows without requesting focus and hides through the existing controller. Interactive menus keep separate display ownership. The Host receives cleanup custody before loading and owns the two-second reading window; failed cleanup blocks replacement until explicit retry. Exact renderer receipts apply clearRootSearch and Default/Immediate return-to-search behavior without ordinary command close; Suspended retains the view/draft. Default follows the existing launcher policy. Cancellation retains an already-dispatched screen receipt through its original deadline, early closure replies before retiring ownership, and confirmed cleanup is not repeated. Passive Toasts retire after root pop; accepted actions/fields/Toast callbacks and their original native-effect contexts survive until completion, and later hidden Toast calls release bounded child slots. Source/DOM/selected Main/fake-native/actual offline first-party child checks establish these paths, not painted pixels or native focus/stacking. Task14, feedback and the full handoff remain open for guarded rendered/native/signed/installed/human proof and session-preserving confirmAlert. The installed app is unchanged; restart Electron after the later complete, verified build/install. See `.beads/reports/2026-10-18-raycast-hud-desktop.md`.

Confirmation API groundwork now exposes confirmAlert, frozen Alert.ActionStyle/legacy aliases and types, exact literal options and copied immutable ImageLike data (`4f802471`). It awaits a captured boolean answer and the selected local callback, with owner checks after input snapshotting and every await; an input Proxy cannot invoke a retired presenter. OK/Cancel and finite text/payload bounds are TockTeam choices. A Host-only exact-window dialog hold prevents ordinary hiding until every hold releases, while destruction and stale-window cleanup remain available (`c96b52d4`). The hold is not yet wired to presentation. Main/child dialog transport, modal UI/style/icon handling, startup/human-answer lifetime, remembered-choice storage and Reset Confirmation Dialogs are still implementation work in open task `tockteam-qwzg.8.2.15`. Source/API/fake-provider/controller checks are not actual dialog or native/installed/human acceptance; no screenshot or installed change follows. See `.beads/reports/2026-10-18-raycast-alert-api.md`.

User-selected extension folder admission streams directory entries with one 1,152-entry budget across the complete tree, including empty directories, alongside the existing 128-file, 16 MiB and depth-eight limits. An interrupted install with a retained previous version must be explicitly recovered before another approval can rotate it away; this also applies when new current bytes were published but the approval record was not saved. Recovery and later installation leave the command disabled until separately enabled.

Both bundled and user-selected recovery save the validated previous version's approval before removing current bytes or promoting the backup. A failed approval save leaves the previous copy available for retry. A failure during promotion remains recoverable; after promotion, a restarted Desktop already has the restored version's approval instead of consuming or discarding its only backup on another recovery attempt. Bundled recovery preserves saved enablement, while user-selected recovery remains disabled until separately enabled.

Unsupported behavior is isolated rather than emulated:

- Browser Bookmarks and File Search are unavailable on Linux; Simple File Search remains available.
- Appearance Switcher and System Settings are macOS/Windows only; Windows Control Panel is Windows-only.
- Terminal Launcher is unavailable on Linux.
- Custom browser grants are supported only on macOS. Windows and Linux always use the system browser because Node does not provide the required Windows no-follow, identity-bound launch primitive. The Windows controls and settings disposition are disabled while compatible stored values are retained.
- Generic native handler selection is not exposed. However, Terminal Launcher and Workflow explicitly accept bounded user-authored command text after native confirmation. Workflow Execute Command uses fixed `/bin/sh -lc` or Windows `cmd.exe`; command contents are trusted account-level execution, not command-allowlisted or OS-sandboxed. Every Workflow action is approved before any effect begins.
- Linux System Commands currently publishes no native command: Empty Trash is withheld because the production adapter lacks an atomic deletion capability.
- Browser Bookmarks' `favicon` mode currently uses a packaged generic bookmark icon, not a fetched per-site favicon.

## Discovery and Native-Effect Hardening

Discovery is bounded by item, file-size, directory-visit, output, and time limits:

- regular text reads use no-follow and nonblocking file opens where the platform supports them, then validate the opened handle as a bounded regular file;
- custom-browser approval reads use the same nonblocking open policy before checking the opened handle; replacing an approved regular file with a named pipe between selection and opening rejects the grant instead of leaving Desktop startup waiting for a writer;
- Firefox and VS Code SQLite reads run in killable worker threads, not on Electron's event loop;
- unresolved icon and identity operations are capped across rescans so repeated timeouts cannot accumulate unbounded native work;
- macOS application icons are individually capped at 64 KiB and the cache prunes from 128 entries to 96 entries;
- Simple File Search applies one rescan-wide deadline across all configured roots rather than a full timeout per root; once that budget's timer expires, no further root starts, even if clock rounding or a wall-clock change still appears to leave time;
- configured roots and discovered paths are normalized, bounded, and revalidated within their allowed scope; a child name such as `..notes` is valid, while an actual parent component (`../` or `..\\`) remains outside that scope;
- Simple File Search uses Windows path semantics for both drive-letter and UNC home folders, retaining the same home/root, canonical-path, symlink and file-identity checks.

Simple File Search also checks each returned path against its selected folder before publishing a result. Being inside the home folder alone is insufficient: sibling folders and normalized parent escapes cannot acquire result actions. Dot-prefixed child names remain valid; native action revalidation still checks canonical scope and file identity immediately before opening or revealing a result.

The shared folder-settings validator accepts complete Windows UNC paths (for example, `\\\\server\\homes\\name\\Documents`) for both Application Search and Simple File Search. Saving, importing, disk recovery and renderer snapshots retain them. Incomplete UNC roots, drive-relative paths and Windows device namespaces remain invalid. Accepting the setting does not grant path authority: the provider still enforces its existing home/root and file-identity checks before opening a result. Source regressions cover the settings-to-provider handoff; they do not establish a live Windows network-share or installed Desktop proof.

Native helpers never rely on a writable current-directory search:

- Windows application scan and elevation use absolute `%SystemRoot%` PowerShell paths;
- Windows Store launch uses the absolute `%SystemRoot%\\explorer.exe` path;
- Linux desktop launch uses `/usr/bin/gio`, and macOS discovery/file search uses `/usr/bin/mdfind`;
- Windows PowerShell uses `%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`, including identity-bound terminal and OS resolution;
- terminal, workflow, Everything, and operating-system commands resolve through their finite trusted-executable policies.

Windows shortcut elevation is scan-bound and confirmation-gated. Only a bounded regular `.lnk` can receive the administrator action. Main records its SHA-256 during mapping, revalidates identity before and after confirmation, rehashes immediately before launch, and passes the expected digest as data to a fixed PowerShell script. That script opens the shortcut with `FileShare.Read`, verifies SHA-256 while the non-write/non-delete share lock remains held, calls `Start-Process -Verb RunAs`, and releases the handle afterward. Store IDs do not receive elevation or reveal actions.

### Trusted-Extension Paste and Selection

Mandatory trusted-session revocation (owner closure, activation loss, and application shutdown) bypasses bounded mutation-queue admission. The manager revokes input synchronously and coalesces owned cleanup, so a busy queue cannot discard teardown.

The legacy bundled text-only Paste into a captured TockTeam workbench uses its bound `webContents.insertText` and never touches the clipboard. The target is bound to the captured main-frame document as well as the window and address: a full navigation, including a same-address reload, or renderer termination revokes it. Subframe and same-document navigation do not revoke that document. Main checks the target before insertion and again before showing the workbench after insertion completes; a late completion cannot show a replacement page. Repeated captures share one document observer per `webContents`, and a replacement document requires a fresh capture. The legacy external-app Paste captures the clipboard before writing, then checks the text, format set and every format's bytes before restoration; unreadable or changed contents are left untouched, including newer rich content with identical plain text. Restoration also verifies the original format set and bytes before reporting success. If that verification fails, the existing ownership check protects newer clipboard contents from a retry.

Electron 42's macOS `clipboard.writeBuffer()` replaces the pasteboard for each call rather than appending formats. Until there is an atomic multi-format restoration adapter, legacy external Paste rejects a clipboard containing more than one exposed format **before any mutation** and offers Copy instead. Snapshot size is capped at 16 MiB. This is not a native clipboard change-counter guarantee: an identical rewrite cannot be distinguished, and the comparison/restoration sequence is not atomic with another application. Do not claim arbitrary multi-item pasteboard preservation from the Electron format API.

User-installed commands use the structured `Clipboard.paste` route for text, finite numbers, HTML and files. This route prepares content through the fixed native clipboard bridge, then publishes it only for the current owned action. It changes the clipboard and does not promise restoration or rollback. An own TockTeam target reuses the original opening's captured browser-document lifetime and calls that `webContents.paste()` before showing the workbench, because returning focus clears the launcher's origin. Main rechecks the document after showing and hides only the launcher after accepted dispatch. This binds the browser document and its current focused editable, not an immutable TockTutor note or original selection. External targets retain the original process incarnation; explicit menu actions use a fresh external target. Neither the void Electron editing command nor native event posting acknowledges actual insertion. Five-second expiry prevents late publication; it does not interrupt pending preparation or prove a hard caller/decoder/shutdown limit. Source fixtures do not establish live clipboard, permission, focus, Electron/installed or human acceptance.

For an own TockTeam `getSelectedText` call, Main reads only the selection in the original captured browser document through fixed code in a dedicated isolated world, with no extension-supplied script or arguments. Text fields, search, URL and telephone fields, textareas and a single document selection are supported; password and unsupported input types, iframe targets and empty selections are refused. Open shadow focus traversal is bounded. Before converting a document selection to text, Main's fixed reader visits at most 4096 DOM nodes and counts at most 65,536 selected UTF-16 code units, skipping unselected subtrees. Larger or more complex ranges are refused before conversion; accepted ranges retain the browser's selection-text output and still require the existing 64 KiB encoded-result check. This bounds explicit traversal and materialization inputs, not all browser layout work or renderer CPU time. Exact whitespace and Unicode are retained. The original opening, browser document, action and window are checked around the asynchronous read and again before Main returns the result. No clipboard, activation, prompt or mutation is used. Explicit menu/background reads keep the external-target policy, and Finder selection remains a separate read. This captures the current selection of the original document when queried, not an immutable TockTutor note or the selection as it existed before opening the launcher. Pending isolated execution is not interrupted by cancellation; late results are refused. First-party script/Main fixtures do not establish actual Electron selection fidelity or installed/human acceptance.

## Search and Action Authorization

`createLauncherCoreSearch()` supports `fuzzysort` and `Fuse.js`, bounded fuzziness and result counts, alphabetical empty-search behavior, instant providers, favorites, exclusions, history, rescan status, and isolated provider failures. Web-search display labels are capped at 512 characters independently of the original query used to build the browser URL. Whitespace-only queries follow empty-search behavior. A cancelled or superseded initial scan cannot publish the inert cached index. Excluding an item removes it from both favorite membership and ordering before later favorite writes.

Typed-search relevance remains first, followed by pinned membership and local usage for equal-quality matches. Pin priority also applies when launch history is empty. Both engines apply those tie breakers before the visible result limit, across the complete bounded inventory, so an equally relevant pinned or previously used item cannot disappear merely because it was discovered after the first 100 candidates. Weaker pinned matches do not displace stronger ordinary matches.

`LauncherActionStore` is the execution boundary:

- internal items contain finite handler keys and arguments; public items contain display data and opaque `launcher-action:*` IDs;
- IDs are bound to renderer role, `webContents.id`, result set, source extension, and a short TTL;
- publishing a replacement set evicts the previous owner's actions;
- invocation checks owner, expiry, result-set freshness, and exact shape, then consumes the ID before dispatch; finite provider/effect adapters enforce native confirmation, not the action store itself;
- expired actions return only the bounded `expired` result so the renderer can refresh;
- window clearing and provider invalidation revoke ownership before asynchronous work can publish or execute;
- only the currently owned Workflow invocation can be cancelled.

## IPC and Electron Security

The launcher uses `persist:tockteam-launcher` with:

- `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, and `webSecurity: true`;
- deny-all permission request and permission check handlers;
- CSP `default-src 'none'`, same-origin scripts/styles, local/data fonts and images, and `connect-src 'none'`; bundled KaTeX fonts use data URLs. The file-loaded meta CSP's `frame-ancestors 'none'` directive is ignored by Chromium and is not an iframe-embedding guarantee; main-frame IPC identity checks remain enforced;
- the exact packaged `launcher.html` URL for the launcher role;
- denied unexpected navigation and new windows;
- main-frame, sender URL, registered-window role, dedicated-session, and `webContents` identity checks for every IPC handler.

`launcher-preload.cjs` exposes only search/invoke/cancel, surface/local settings reads, theme/locale subscriptions, history recording, dismiss/open-settings, and finite trusted-extension view/event/close/status/trust/first-use operations. Opening a command is action-mediated; there is no renderer-selected generic session-open API. Composition is bundled, and rescan is an action.

Settings snapshot/update/import/export/reset and native selection/revocation live on the canonical workbench's `dshDesktop.launcher.settings` bridge in `src/preload.ts`, guarded by workbench main-frame/origin ownership—not the launcher's file URL and dedicated session. Neither bridge exposes raw `ipcRenderer`, arbitrary channels, secrets, native-picker grant paths, or generic native capabilities.

## Network Boundary

Main-owned JSON requests are limited to the built-in HTTPS provider destinations used by currency data, DeepL, and Google/DuckDuckGo suggestions. Callers pass an exact expected origin and pathname; redirects are rejected; request bodies are capped; response bodies are streamed with a 1 MiB limit and strict UTF-8/JSON parsing; cancellation closes readers.

Host resolution must contain only public addresses and is capped at 32 results. The DNS preflight is not a transport-level address pin, so it is not treated as the sole SSRF defense: fetched origins are immutable built-in HTTPS hosts, TLS validates the requested hostname, and user-defined Custom Web Search engines are opened as browser navigation rather than fetched or read by Electron main. Do not generalize `requestJson()` to accept user-configured origins without adding connection-bound address validation.

DeepL keys stay encrypted and main-owned. They never enter renderer snapshots, logs, exports, result labels, or error payloads.

DuckDuckGo suggestions and browser search use the same reviewed region mapping for all seven offered locales: English, Swiss German, French, Japanese, Korean, Simplified Chinese and Traditional Chinese. The supported-locale set derives from that mapping so a saved offered locale cannot silently fall back to the English region. Region codes follow [DuckDuckGo's published parameters](https://duckduckgo.com/duckduckgo-help-pages/settings/params).

The user-selected Linear sign-in helper binds its loopback callback before offering authorization and checks cancellation again after binding. Malformed callback targets receive a bounded HTTP 400 response while valid sign-in can continue. Success, cancellation, timeout and failure close the listener and its connections; authorization codes and PKCE verifiers remain outside the launcher renderer.

## Settings and Persistence

### Per-Extension Settings

Expand **TockLauncher** in the Settings sidebar. **General** opens shared search, appearance, lifecycle, browser, storage and update controls. **Extensions** lists installed, platform-supported compatibility extensions, including disabled ones so they can be re-enabled. **Built-In Tools** is a separate, initially collapsed group of platform-supported `LAUNCHER_COMPOSITION` tools; Windows Control Panel is hidden on macOS. Each group has its own search field for names and setting labels. Installation visibility comes from existing read-only settings snapshots and refreshes when Extensions is toggled or the window regains focus; reading this list never installs or starts an extension. Loading, empty, and failed reads are distinguished. All 27 destination identities remain registered for existing deep links, unavailable-state explanations, and saved settings; hiding an entry never deletes its data. Deep links open the relevant group and clear its search. The sidebar and forms are localized in English and Chinese. Provider editors and DeepL's write-only key belong to their individual pages. There is no second set of navigation tabs or oversized extension list inside the content area.

**Extension Settings** in a launcher's result action menu or active compatibility-command header opens that exact canonical page. Ctrl/Cmd+, still opens TockLauncher settings. Navigation accepts only finite identities; it grants no command, filesystem or installation authority. Unavailable and no-options extensions keep their destinations and saved compatibility values.

Editors stay mounted while moving between extensions or General. Rejected text/JSON, workflow and folder drafts remain editable; Escape or leaving Settings offers **Keep Editing** or **Discard and Leave** when changes remain unsaved. Switching workflows or adding one also requires confirming unsaved changes; reselecting the current workflow preserves its draft, and Escape dismisses only the nested confirmation. Terminal toggles preserve saved selections for other platforms. UUID format switches use the nested generator format unless an explicit scalar override exists. A pending write is not an accepted snapshot. Existing storage/import/export/reset scope is unchanged and does not include the separate compatibility preference files.

Google Translate exposes **Languages**, **Behavior** and **Network**. **Advanced → Proxy Override** accepts only an explicit HTTP/HTTPS URL without credentials; **Use System Proxy** clears it. Detected system proxies never enter settings snapshots. Legacy private overrides are redacted and retained unless explicitly cleared or replaced. Language defaults do not reset saved language sets. Kaomoji exposes **Display Mode** and **Primary Action**. Can I Use exposes display preferences and pinned exact **Browser Targets**, not automatic/workspace selectors.

Compatibility reads and writes use the workbench-guarded `getExtension`, `updateExtension` and `setExtensionEnabled` methods. Main selects the existing stores. Opening a page neither starts a child nor installs/enables an artifact. Enablement remains an explicit operation over approved installed trust state. Canonical and command-inline writers enforce the same pinned language catalog and share serialized, opaque revision-fenced updates; conflicts preserve drafts and **Refresh Settings** merges unchanged fields before another save. Changing enablement never acknowledges a newer preference revision. Preference changes take effect on the next command invocation.

All expandable TockLauncher Settings sidebar menus must use `LauncherSettingsMenu` from `src/launcher-settings-navigation.tsx`, including future nested menus. It provides the shared 200 ms reversible reveal and rotating arrow, skips motion under `prefers-reduced-motion: reduce`, and keeps closed content mounted but inert and hidden from assistive technology. Do not duplicate disclosure markup or add per-menu animation styles.

`src/launcher-extension-settings.ts` is an inert finite presentation/ownership catalog, not a plugin loader or form engine. `scripts/trusted-raycast-settings-catalog.mjs --check` verifies language and browser-target choices against admitted pinned data. The pinned DSH shell exposes flat section slots. `src/launcher-settings-navigation.tsx` contributes a lifecycle-owned sidebar portal through `settings.action`, preserving the original shell button as its activation owner and keeping all editors in the one `settings.section` draft boundary. No installed DSH code is modified. `scripts/launcher-extension-settings-proof.mts` checks the actual pinned Settings shell, preload/IPC, isolated persistence, sidebar/draft recovery, locale/theme/layout, and next-invocation behavior after build/runtime staging. Its current command directly spawns Electron: do not run it as-is under the extended-display-only guard. Reuse its assertions against an owned guarded instance or report this proof as unavailable until its launch path is adapted.

### Storage Ownership

The generated catalog contains 100 reviewed settings rows plus two internal keys (`favorites` and `searchEngine.excludedItems`), for 102 runtime keys. `launcher-setting-keys.ts` and `launcher-settings-contract.ts` accept only these keys and typed, bounded values. `launcher-settings-model.ts` distinguishes editable, status-only, and internal values: compatibility hotkey spelling, automatic-rescan/interval, language, and theme rows are not independent runtime controls. Lifecycle/custom-browser controls disable inapplicable platforms; discovery folder fields remain editable compatibility data even for another platform.

DSH ThemeService owns appearance. Main projects `{ mode, skinId, revision }`; the isolated launcher uses reviewed skin tokens or built-in light/dark tokens and ignores older revisions. Canonical locale is projected separately as English or Chinese. Stored Ueli theme/language fields do not override those services.

Sensitive values use Electron `safeStorage`. Main-owned browser path/name fields cannot be written by the renderer or imported. Imports omit main-owned and sensitive values while preserving the existing encrypted secret; exports omit both classes.

```text
<userData>/launcher/
  settings.json
  settings.json.bak
  search-index.json
  search-index.json.bak
  logs.json
  logs.json.bak
  usage-ranking.json
  usage-ranking.json.bak
  external-settings-grant.json
  external-settings-transaction.json
  external-backups/
  custom-browser-grant.json
  application-icons/
  trusted-raycast-trust.json
  trusted-raycast-preferences.json
  trusted-raycast-state.json
  trusted-raycast-install/
    current/
    previous/
    stage/
    kaomoji-search/{current,previous,stage}/
    can-i-use/{current,previous,stage}/
```

Translate retains the unsuffixed compatibility filenames above. Kaomoji Search and Can I Use use `trusted-raycast-{trust,preferences,state}-<extensionId>.json`; paths are main-selected, and not every feature writes every file.

Persistence rules:

- the managed launcher root must be a real directory, never a pre-existing symlink; POSIX establishes `0700` through a checked directory handle, while Windows relies on inherited app-data ACLs rather than claiming to establish an owner-only ACL;
- exports retain existing user-selected directory permissions while creating private files; managed writes still enforce private directory permissions;
- settings, index, logs, usage ranking, grants, and transactions are bounded and independently validated;
- provider log text replaces NUL, carriage returns and line breaks before persistence so logs remain valid for Settings snapshots and restart recovery;
- managed writes use exclusive no-follow temporary files, file synchronization, atomic rename, directory synchronization, and validated backups;
- a successful managed settings reset clears both the primary and recovery copy; later missing/corrupt-primary recovery must not resurrect cleared settings or secrets;
- mutations are serialized; usage ranking updates in memory before best-effort persistence so opening-screen search never waits on disk, and reset fencing prevents stale writes from restoring cleared usage;
- a settings reset checks cancellation after acquiring the mutation queue; it fences queued usage and removes ranking/recovery bytes only after the settings reset is accepted by storage. A reset canceled before it starts or rejected by settings publication preserves Recent history and queued launches across restart, while a completed reset still blocks older queued ranking snapshots from restoring that history;
- the inert cached index drops dynamic image data and acquires no authority until current actions are republished;
- external grants bind canonical path, canonical parent, device, and inode;
- external selection reopens and parses the selected settings inside the serialized adoption operation; same-inode editor changes made while selection waits are adopted from their current valid bytes, and invalid content rejects adoption;
- startup revalidates path/handle identity and canonical parent path; grants do not persist a parent-directory inode;
- same-inode external content drift durably retires the stale grant rather than overwriting editor changes or re-adopting the file on restart; reselection is required;
- export rejects the active external file and hard-link aliases;
- external saves stage `next.json` in a private sibling directory and persist a version-2 journal with previous/next grants and the previous-content SHA-256;
- main renames the selected file to sibling `previous.json`, checks the displaced content, then publishes the new inode by hard link; this fails rather than overwriting an intervening editor save, but deliberately creates a brief missing-path interval;
- backup/grant updates, file and directory synchronization precede transaction cleanup; conflicting editor/recovery versions remain beside the selected file;
- startup supports legacy version-1 journals and version-2 missing-path/published recovery only while the persisted grant still authorizes the transaction;
- unsupported platforms expose external files as read-only and reject mutation before touching the selected file.

Node has no portable descriptor-relative compare-and-replace primitive. External publication is therefore not an atomic replacement with uninterrupted destination availability: displacement plus no-overwrite publication preserves conflicting versions rather than claiming a race-free save. Keep this confined to the user-selected file in its user-writable parent; never widen it to privileged/shared-directory mutation.

Preferences for all three compatibility features are validated and saved through main. Translate/Kaomoji cached state is different: the trusted child writes a main-selected state path through `useCachedState`. Both use bounded regular-file reads and validated atomic writes. Translate uses its dedicated compatibility module, a 512 KiB serialized limit, and at most 128 saved language sets validated against the pinned language catalog; invalid cached files are ignored without being rewritten on load.

User-installed Form fields support explicit `storeValue={true}` for the currently supported text/password/textarea/checkbox/Dropdown/TagPicker/DatePicker types. The child captures typed immutable values before `Action.SubmitForm`, preflights the saved snapshot, and writes only after the callback accepts; edits, blur, cancellation, false returns and rejected promises do not change the remembered values. Controlled props still win, and refs reset to the declared default rather than the remembered value. Restoration is lazy and does not invoke change callbacks. A typed field change does not inherit a different kind's saved value.

This uses the existing private extension state file and atomic named-cache writer, with a command namespace and React Form identity; LocalStorage/default-cache clearing and another extension/command/Form do not erase or inherit it. A stable mounted Form order is required across cold opens; persistence identity for dynamic navigation/reordering remains unverified. Snapshots are bounded to 64 field records / 4 KiB, within the existing 64 KiB / 256-entry extension file. Oversized or invalid records fail without truncation, partial replacement or rewriting on load. Old absent fields remain recoverable; known overflow rejects before the callback. A later storage failure still reports failed persistence, but cannot roll back effects an extension already performed inside its submit callback. Private files are mode `0600`, not encrypted or Keychain-backed; extensions must not mistake form persistence for credential storage. The real owned-Desktop fake-only save/close/reopen and exact-state-seeded app-restart proof is in `.beads/reports/2026-10-02-raycast-form-persistence/README.md`. No full API, dynamic navigation, installed-release or real-credential claim follows from this checkpoint.

LocalStorage, Cache and remembered Form values share the checked regular-file reader: it binds the selected file to the opened handle, rejects links and non-regular files, and enforces the 64 KiB limit on the bytes actually read. A file replaced or enlarged between selection and opening fails without following the replacement or rewriting stored data. This is managed API validation, not a filesystem sandbox for approved extension code.

Approved user-installed commands additionally support the verified `Form.DatePicker` / `FormDatePicker` subset: `Date` and `DateTime` modes, `Date | null` SDK values, declared defaults/controlled values, change/focus/blur callbacks, focus/reset refs, and inclusive mode-aware `min`/`max`. The existing private transport/cache holds canonical ISO strings or null; public callbacks/submission receive fresh Date objects, not strings. Native `date`/`datetime-local` controls edit local wall-clock values, preserve an unchanged original instant (including subseconds/duplicated DST hours), reject nonexistent local times/out-of-range edits accessibly, and clear explicitly to null. Only the relevant SubmitForm is blocked by its invalid date draft; ordinary reset and unrelated healthy Forms remain usable. Explicit SDK reset clears a rejected native draft even when its stored default has not changed, without erasing ordinary focus patches or valid unacknowledged edits.

The first-party, offline Desktop proof covers defaults/bounds/required validation/reset/focus/keyboard submit/accepted save/cancellation/cold-child restore and a fresh Desktop host seeded only with the exact approved install/cache; four dark/no-skin screenshots and cleanup evidence are in `.beads/reports/2026-10-02-raycast-native-date-desktop/README.md`. This is not full DatePicker or full Tinycast compatibility: `isFullDay` remains explicitly unsupported until its public encoding is known; natural-language dates and native OS calendar-popup keyboard behavior are unverified. Unrepresentable native calendar years fail visibly rather than silently becoming null. No installed-release, system-appearance matrix, additional native effect, account/credential or OS-sandbox claim follows from this subset.

## Lifecycle

`LauncherLifecycleController` maps compatibility settings onto one Desktop owner:

- one optional tray, dock visibility, the launcher shortcut, always-on-top, visible-on-all-workspaces, and startup visibility;
- shutdown fences unfinished Dock updates and startup display: late completions cannot recreate the tray, re-enable launcher controls, or execute a queued overlay toggle;
- overlapping workbench readiness signals share one startup attempt, waiting for native setup and any startup display or queued toggle. They observe the same failure, and a later readiness signal can retry a retained intent; a second signal cannot prematurely mark startup complete;
- `show` and `centerWindow` reuse the overlay;
- About, Extensions, and Settings route to the existing workbench;
- rescan invalidates provider/action state before rebuilding the index;
- main-frame document navigation, including a same-URL reload, revokes actions and provider ownership without discarding the reusable window; same-document and subframe navigations do not count as document replacement;
- Workflow cancellation awaits the command effect's bounded cleanup before returning; POSIX shell exit also drains its process group, preventing ordinary background children from keeping inherited pipes alive. A failed group stop or unconfirmed drain is reported and audited as failed cleanup even if the shell closes, cancellation arrives, or the output limit was exceeded. This is not confinement against escaped process groups, nor a Windows Job Object guarantee;
- import and reset synchronize settings and queue a secure relaunch;
- quit uses TockTeam's existing secure shutdown;
- `--toggle` is queued before readiness and drained after the workbench is ready;
- ordinary second instances activate the existing workbench.

Platform-inapplicable lifecycle controls do not write values: Dock visibility is macOS-only and all-workspaces visibility is disabled on Windows.

## Build, Packaging, and Installation

`scripts/build.mjs` emits:

```text
dist/launcher.html
dist/launcher.js
dist/launcher.js.map
dist/launcher.css
dist/launcher-preload.cjs
dist/launcher-preload.cjs.map
dist/launcher-assets/**
dist/trusted-raycast/artifact.tar
dist/trusted-raycast/build.json
dist/trusted-raycast/child.mjs
dist/trusted-raycast/resolution.mjs
dist/trusted-raycast/google-translate.png
```

The same `artifact.tar`, `build.json`, `child.mjs`, and `resolution.mjs` files are emitted under `dist/trusted-raycast-kaomoji/` and `dist/trusted-raycast-can-i-use/`, with `kaomoji-search.png` and `can-i-use.png` respectively.

`scripts/build.mjs` unconditionally uses all three repository-owned reviewed archives. It does not read `TRUSTED_RAYCAST_ARTIFACT_TAR`; that variable belongs to selected verification/tracer workflows, not ordinary build selection. `scripts/trusted-raycast-build.mjs` verifies the archive before extracting or compiling, emits the attested child and resolver, copies the reviewed icon, and preserves the admitted archive bytes.

The Electron package is `@tockteam/desktop@0.1.14`, product name `TockTeam Desktop`, application ID `ai.deepseek.tockteam-desktop`, with ASAR packaging and all three compatibility directories plus launcher files explicitly admitted by `package.json`. Native display surfaces use `TockTeam`; package/bundle identity remains `TockTeam Desktop`. The staged DSH and Node runtimes remain extra resources owned by the unified TockTeam distribution. The proven compatibility-child baseline is Node `24.20.0`; a stale staged Node 26 runtime fails the existing `playTTS` regression gate and must be fully restaged, not treated as passing build evidence. `--quick` currently refreshes Desktop bundles only and does not upgrade an existing Node binary; use `DSH_DESKTOP_NODE_VERSION=24.20.0 node scripts/stage-dsh.mjs` when replacing that runtime.

`scripts/install-mac.mjs` and `scripts/install-windows.mjs` perform validated pending-copy/extraction, atomic promotion, backup, rollback, and cleanup. The Windows installer creates the fresh destination's parent before acquiring its exclusive lock. Their lock directories contain process ownership metadata; stale takeover uses an exclusive recovery claim and revalidates the same owner and inode before replacement, so a dead installer's lock is recoverable while a live installer remains exclusive.

Installed evidence is described by `scripts/ueli/installed-evidence-catalog.json`. Checked-in reports prove only their recorded platform, commit, identity, lifecycle, and security observations. Workflow configuration is not execution proof; signing, notarization, and public distribution require their own evidence.

## Verification

Use the smallest focused tests first. Run typecheck/build for code changes; broader source, package, and installed gates have distinct cost and evidence scopes:

```bash
pnpm typecheck
pnpm test
pnpm run build
pnpm audit:ueli-package-feasibility
pnpm audit:installed-evidence
node --test tests/trusted-raycast-*.test.ts
node scripts/launcher-electron-smoke.mjs --trusted-raycast
pnpm test:launcher:electron
pnpm test:launcher:packaged
```

On macOS, run `pnpm test:launcher:electron` only for changes affecting Electron, launcher behavior, preload/IPC, packaging, or a required final Desktop smoke—not for isolated browser styling. The Electron/packaged commands above spawn applications themselves and are not permitted under the extended-display-only guard until adapted to an owned guarded launch. Run `pnpm test:launcher:installed` only after focused checks pass and once for the final evidence commit, with `TOCKTEAM_INSTALLED_SMOKE_TEMP_ROOT` inside a `.noindex` cache directory. Never run installed smokes concurrently, and stop every Electron app, server, and child process started for verification. In an extended-display-only session, launch Electron/browser verification through the guarded `extended_display` tool and use only its owned CDP endpoint; existing shell-spawning proof scripts are not an alternative launch path. No main-screen fallback, native dialogs, user-app attachment or OS-level input is allowed. Never touch the user's clipboard for a regression check without immediate explicit permission.

The root `node:test` suite contains focused contracts for IPC, ownership, provider races, native effects, persistence recovery, settings, renderer behavior, packaging, installers, and evidence freshness. Mutation-style package tests reject missing assets, dependency drift, stale evidence, unsafe paths, and widened authority.

Fresh-profile compatibility proofs must open the bundled command directly, not wait for an obsolete **Approve and Open** screen; explicit removal/disablement recovery is a separate scenario. The Translate tracer supplies its extension identity and explicit Chinese target languages, with an offline admitted-source success regression. Installed compatibility proofs skip non-macOS platforms. Historical TTS proof cannot satisfy a current playback gate: a responding upstream without observed playback fails; an unavailable upstream records a partial/inconclusive result, not a current TTS pass.

Standalone overlay proofs must verify the real `750 × 475` window size and centered placement after guarded display placement, without stretching the launcher to fill the `1512 × 949` capture viewport. A native-size overlay screenshot is supplementary and does not by itself satisfy the project-wide `3024 × 1898` Desktop screenshot contract. Source-contract tests are not fresh visual evidence. The September 26 audit passed typecheck/build and focused regressions, but its broad launcher run retained three environment-denied process-inspection failures; see `.beads/reports/2026-09-26-tocklauncher-audit.md` for exact commands and limits.

The October 2 first automation run repaired five reproduced storage, search-region and sign-in defects. Its broad source checks passed 1,189 tests with 14 explicitly skipped gates, and an owned Electron/Playwright check exercised the French DuckDuckGo instant-search action with native browser effects replaced by a private fixture. The direct Desktop build and typecheck passed; `pnpm run build` stopped during unrelated dsh-TUI dependency preparation. No installed-release or fresh screenshot evidence is claimed. Commands, scope and complete process cleanup are recorded in `.beads/reports/2026-10-02-tocklauncher-review-0642.md`.

The October 2 activation follow-up repaired a reproduced shutdown race during listener startup and tested an immediate replacement listener. The combined launcher/Raycast/CLI/Ueli source gate passed 1,206 tests with 14 explicit skips; direct Desktop build and typecheck passed. Electron 42.3.0's Node runtime also exercised cancellation, replacement activation and complete loopback closure without creating a window or performing a native effect. This is runtime evidence, not a visual or installed-release proof. Exact commands and process cleanup are in `.beads/reports/2026-10-02-tocklauncher-activation-review.md`.

The October 2 provider/data follow-up repaired duplicate keyed result placements in both compatibility children and a Kaomoji preferences rejection caused by a selected-extension-only form marker. The final source gate passed 1,222 checks with 14 explicit skips; typecheck, direct Desktop build and the real bundled Kaomoji runtime proof passed. A headless browser exercised the production selected-extension component with an approved offline child, verifying reorder/insert/remove and the matching row action. Its separately labeled component capture uses a `750 × 800` fixture frame inside the required `1512 × 949` CSS viewport at 2× scale (`3024 × 1898` image), dark theme and no skin. This evidence covers isolated source/component behavior; native Desktop layout and installed-release behavior require separate checks. Exact commands, source hashes, screenshot and complete owned-process cleanup are in `.beads/reports/2026-10-02-tocklauncher-provider-data-review.md`.

## Maintenance Rules

- Preserve the Desktop/Web/TUI ownership boundaries and DSH Profile + Loader as the only composition mechanism.
- Keep provider additions finite: schema, main adapter, renderer projection, assets/notices, tests, build admission, and packaging evidence must change together.
- Never expose a generic command, path, IPC channel, network destination, plugin loader, or executable selector to the launcher renderer.
- Keep React external/singleton and use public `@tockteam/ui/<component>` exports.
- Keep all UI labels in Title Case and body copy in sentence case; preserve semantic tokens, native semantics, visible focus, and reduced motion.
- Update this document when the Ueli pin, composition, workspaces, trust boundary, platform support, persistence protocol, or evidence scope changes.
