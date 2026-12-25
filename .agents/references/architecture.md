# TockTeam Architecture and Plugin Boundaries

## Goals

TockTeam provides Desktop, Web, and TUI over one pinned DSH runtime.
The surfaces share sessions, Profiles, plugin contracts, and local
capabilities, while each package carries only the interaction layer it needs.
Lightweight deployments do not have to install Electron.

Design principles:

- Reuse DSH Profile, Loader, locale, settings, and ThemeService contracts.
- Desktop is the full distribution; Web and TUI can be packaged separately.
- Keep one Host and one permission boundary for each capability.
- Human and Agent plugin actions share the same preview and commit transaction.
- Synchronize upstream features without replacing the TockTeam UI or themes.

## Surface architecture

```mermaid
flowchart TB
  CLI["tockteam"] --> Desktop["desktop\nElectron + Web runtime"]
  CLI --> Web["web\nHTTP + Web runtime"]
  CLI --> TUI["tui\ndsh-TUI renderer"]

  Desktop --> Core["Pinned DSH runtime"]
  Web --> Core
  TUI --> Core
  Core --> Profiles["Profile + Loader"]
  Profiles --> Plugins["TockTeam and third-party plugins"]
  Plugins --> Host["Workspace · PTY · Git · Browser"]
```

`tockteam` only selects an interaction surface. Runtime capabilities remain
under DSH Profile and Loader management, so separate packages never create a
second plugin system.

## Distribution boundaries

| Package | Includes | Excludes |
| --- | --- | --- |
| Full/Desktop | Electron, Web runtime, TUI, Node, bundled plugins, unified CLI | Nothing |
| Web-only | HTTP/Web runtime, Node, Web-compatible plugins, unified CLI | Electron and native window features |
| TUI-only | dsh-TUI renderer, Node, TUI-compatible plugins, unified CLI | Electron and browser UI |

Desktop itself uses the Web UI, so TockTeam does not ship a degraded
"Desktop-only" package. Web-only and TUI-only remove Electron; TUI-only is
the smallest supported distribution.

## Bundled plugins and upstreams

| Plugin | Relationship | TockTeam boundary |
| --- | --- | --- |
| `@tockteam/desktop` | Native | Unified entry, window, menu, bridge, and bundled-plugin registration |
| `@tockteam/better-sidebar-runtime` | Pins [`DSH-better-sidebar`](https://github.com/omdsh-dev/DSH-better-sidebar) | Builds the upstream Host for PTY, Files, Git, history, and commit diff |
| `@tockteam/sidebar` | Downstream Better Sidebar UI adapter | Reuses the Host while retaining TockTeam layout, icons, themes, Review, and comments |
| `@tockteam/panel-controls` | Downstream implementation of the `dsh-web-panel` interaction model | Unified Terminal dock without a separate Web Terminal install |
| `@tockteam/pinned-summary` | Native | Session summary, half-height card, and content-gutter management |
| `@tockteam/plugin-marketplace` | Adopts lifecycle ideas from `plugin-registry` and `dsh-hub` | One Loader, isolated preview, risk approval, TOFU source lock, and recovery |
| `@tockteam/skins` | Downstream implementation of the `dsh-skins` ThemeService model | One skin id set, Host persistence, Web/Desktop CSS, and TUI palette adapters |
| `@deepseek-harness-tui/dsh-tui` | Pins [`dsh-TUI`](https://github.com/ccch1mneyyy/dsh-TUI) | Upstream owns terminal rendering, session interaction, commands, and terminal compatibility |
| `@tockteam/tui` | Downstream Profile adapter for `dsh-TUI` | Unified `tockteam tui`, TockTeam TUI identity, defaults, packaging, and DSH data boundary |

Downstream plugins periodically inspect upstream features and adapt them to
the current DSH contracts. Upstream code, the TockTeam UI, and final permission
boundaries remain separate layers.

TockCoder is the `/tockcoder` coding workspace on Desktop and Web, composed
from DSH sessions/conversation plus the sidebar, terminal dock, and pinned
summary—not a separate agent runtime.

`@tockteam/skins` is the only skin-definition module for all three surfaces.
Web and Desktop adapt the catalog to DSH CSS tokens; TUI adapts the same ids
to the upstream native `/theme` palettes. TUI retains upstream hot switching
and its picker, then mirrors the choice into the shared `skins.json` on the
next launch. There is no second theme loader.

## Plugin installation transaction

```mermaid
stateDiagram-v2
  [*] --> Discovered
  Discovered --> Prepared: prepare
  Prepared --> Previewing: preview in isolation
  Previewing --> Discarded: discard
  Previewing --> Applied: approve and apply
  Applied --> Disabled: disable
  Disabled --> Applied: enable
  Applied --> Previous: update
  Previous --> Applied: recover
  Discarded --> [*]
```

`installed` and `enabled` are separate states. Installation and updates pin
the source and commit before entering an isolated preview. Only explicit
application changes the current Profile. Agent-initiated installs use the
same transaction and risk approval and cannot bypass the Loader.

## Installed TockLauncher evidence

The installed smoke supports a disposable macOS app and a Windows portable
`.tar.gz` archive built from the supported directory artifact; Windows archive
installation restores its bounded runtime-link manifest as junctions before the
atomic swap. It also supports real Debian/AppImage lanes on Ubuntu. The
historical macOS arm64 report recorded unsigned/internal macOS ad-hoc evidence
at commit `63a72645`: identity, resources, security, actions,
settings/reinstall, rollback, cleanup, and native Launch Services
second-instance behavior. Hosted run `33295632276` recorded passing Windows
portable archive and Linux Debian/AppImage installed smokes at
commit `ed39e301`; run `33301125258` refreshed those historical reports at commit
`455db8ca`. Hosted run `33342761994` passed Linux Debian/AppImage at commit
`63a72645`, including controlled validation failure and recovery using the
preserved prior Debian package from run `33301125258`. Those reports were
later removed and the runtime changed. The repository recreation retired those
hosted runs. Historical run [#35339263744](https://github.com/taowang1993/tockteam/actions/runs/35339263744)
checked `a6326d27` using Linux baseline `35337301769`. The historical
Linux package rollback row was workflow-required.

[Run #51709598308](https://github.com/taowang1993/tockteam/actions/runs/51709598308) verified
version `0.1.14` at commit `e2b0b556`. The [three installed reports](../../scripts/ueli/evidence/)
cover all 27 required checks on macOS arm64 (12), Windows x64 (7) and Linux
x64 (8). The Mac used an ad-hoc signature for internal testing. On Linux,
the test induced a validation failure, reinstalled the Debian package from
[run #51691665389](https://github.com/taowang1993/tockteam/actions/runs/51691665389)
and verified the restored application and settings. Windows Control Panel was unavailable
on the runner. The test verified the confirmation requirement without
requesting administrator privileges. The smoke requires exact
identity/version/resources, renderer security, lifecycle, and cleanup reports
before promotion. Vendor results are explicitly bounded no-follow scans, not
global source-absence proof. No workflow configuration alone counts as a
passing run or publication claim. Signing, notarization, and public distribution
remain unproven. Trusted Raycast compatibility invocation remains macOS-only;
Windows/Linux reports do not claim execution of those commands.

## Security boundaries

- Web binds to loopback by default; LAN exposure requires trusted authorities.
- Files, PTY, and Git requests are bound to the active Session and Workspace.
- Marketplace candidate, current, and previous states remain separate.
- A source receives a TOFU lock on first use; later commit changes need review.
- The Electron bridge exists only on Desktop; Web does not emulate its rights.
- TUI starts only on a real TTY and retains the active DSH Profile's sandbox
  and approval policies.

## Naming and data compatibility

User-facing names are **TockTeam Desktop**, **TockTeam Web**, and **TockTeam TUI**.
Internal package ids, the bundle id, and existing data directories remain
stable so upgrades preserve sessions, settings, and credentials.
