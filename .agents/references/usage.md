# Installation, operations, and troubleshooting

## Choose a distribution

- Install **TockTeam Desktop** for the complete local workbench.
- Install **TockTeam Web** for browser-only use without Electron.
- Install **TockTeam TUI** for terminal-only use without Electron or browser UI.

The full distribution includes all three surfaces, so one installation
supports `desktop`, `web`, and `tui`.

## Install the full distribution

### macOS

1. Download the DMG from the latest Release.
2. Drag **TockTeam Desktop** into Applications.
3. For an unnotarized test build, right-click the app in Finder and choose
   **Open** on first launch.

If a verified Release download remains quarantined, apply this to the actual
downloaded file:

```sh
xattr -d com.apple.quarantine ~/Downloads/TockTeam-Desktop-*.dmg
```

Install the unified command:

```sh
sudo ln -sf \
  "/Applications/TockTeam Desktop.app/Contents/Resources/bin/tockteam" \
  /usr/local/bin/tockteam
```

### Linux

AppImage:

```sh
chmod +x TockTeam-Desktop-*.AppImage
./TockTeam-Desktop-*.AppImage
```

deb:

```sh
sudo apt install ./TockTeam-Desktop-*.deb
```

### Windows

Windows artifacts are not currently published in GitHub Releases. The
`pnpm run dist:win` command remains available for source builds and emits a
finite `TockTeam-Desktop-*-x64.tar.gz` portable archive. From the Windows
source checkout, install it with:

```powershell
node scripts/install-windows.mjs <archive> [destination]
```

Omit `destination` to use `%LOCALAPPDATA%\TockTeam\Desktop`. The installer
uses the archive's bounded runtime-link manifest, restores links as Windows
junctions before validation and swap, and keeps a sibling backup. Raw `tar.exe`
extraction followed by launching `win-unpacked/TockTeam Desktop.exe` is not a
supported installation path; a published Windows installer is not claimed.

## Install Web-only

```sh
tar -xzf tockteam-web-*.tar.gz
cd tockteam-web-*/
./bin/tockteam web
```

Common options:

| Option | Default | Description |
| --- | --- | --- |
| `--host` | `127.0.0.1` | Bind address |
| `--port` | `3080` | Listen port; `0` selects a random port |
| `--data` | `~/.tockteam-web` | Writable Web data root |
| `--no-open` | off | Do not open the browser automatically |
| `--trusted-host` | none | Add a trusted authority; repeatable |

Equivalent environment variables include `TOCKTEAM_WEB_HOST`,
`TOCKTEAM_WEB_PORT`, `TOCKTEAM_WEB_HOME`, and `TOCKTEAM_WEB_OPEN`. Press `Ctrl+C`
for a graceful shutdown.

Do not bind to `0.0.0.0` without an access boundary. For LAN exposure, add
`--trusted-host` and put authentication and TLS in a trusted reverse proxy.

## Install TUI-only

```sh
tar -xzf tockteam-tui-*.tar.gz
cd tockteam-tui-*/
./bin/tockteam tui
```

TUI requires a real interactive terminal. It uses the alternate screen by
default; upstream `dsh-TUI` owns fullscreen selection, scrolling, and copy
behavior.

## Unified commands

```sh
tockteam desktop
tockteam web
tockteam tui
```

- `desktop` opens the installed app and falls back to the Electron development
  entry when run from a source checkout.
- `web` starts the HTTP service and prints its URL.
- `tui` initializes its Profile and attaches the upstream renderer to the
  current terminal.

Common TUI options:

| Option | Default | Description |
| --- | --- | --- |
| `--cwd` | Current directory | Workspace |
| `--data` | `~/.tockteam` | TockTeam TUI Profile, session, and configuration root |
| `--resume` | New session | Resume a Session id |
| `--lang` | Upstream preference | `zh` or `en` |
| `--preset` | `standard` | Initial Agent preset |
| `--inline` | Off | Preserve terminal scrollback instead of alternate screen |

## Desktop operations

| Action | macOS shortcut |
| --- | --- |
| Toggle the left sidebar | `⌘B` |
| Toggle the bottom Terminal | `⌘J` |
| Toggle the right sidebar | `⌥⌘B` |
| Open Review | `⌃⇧G` |
| Open Browser | `⌘T` |
| Open Files | `⌘P` |
| Start a Side chat | `⌥⌘S` |
| Leave sidebar focus mode | `Esc` |

Settings covers language, models, permissions, Agent presets, plugin config,
and TockTeam skins. Its modal covers and blurs every workspace and sidebar.

Choose Default, Navy, Jade, or Ember from Settings on Web or Desktop.
In TUI, run `/theme` to select a Light or Dark variant of Navy, Jade, or
Ember. The choice applies immediately and survives restarts.

## Plugin marketplace

Recommended flow:

1. Choose a plugin from Not installed.
2. Inspect its source, commit, permissions, and risk level.
3. Prepare a candidate and preview it in an isolated Profile.
4. Discard it if the result is unsuitable; the current Desktop is unchanged.
5. Apply it explicitly, then enable it separately when needed.
6. Recover the previous state if an update fails.

An Agent can initiate the same operation through chat, but still passes
through preview, risk approval, and apply. It cannot directly mutate the
current Profile.

## Run and package from source

```sh
git submodule update --init --recursive
pnpm install
pnpm run build:dsh
pnpm run build
pnpm run stage:dsh
export PATH="$PWD/bin:$PATH"

tockteam desktop
tockteam web --port 3080
tockteam tui
```

The default source build resolves the exact `@deepseek-ai/dsh` tarball and
SHA-512 integrity in `dsh-source.json`. `build:dsh` validates that prebuilt npm
assembly and returns without rebuilding it; `stage:dsh` installs the committed
`scripts/dsh-runtime-<version>-lock.yaml` with lifecycle scripts disabled.

For development against a DSH checkout, its `package.json` version must match
the repository pin:

```sh
DSH_SOURCE=/absolute/path/to/deepseek-harness pnpm run build:dsh
DSH_SOURCE=/absolute/path/to/deepseek-harness pnpm run stage:dsh
```

### Update or Roll Back the DSH Runtime

To update the runtime deterministically:

1. Read the target release's exact package version, registry tarball URL, and
   SHA-512 integrity from the npm registry.
2. Update `dsh-source.json`, including the exact `pnpm@<version>` and its npm
   integrity. Never use a tag such as `latest`.
3. Extract the verified DSH tarball, run that pinned pnpm with
   `install --lockfile-only --ignore-scripts`, and commit the result as
   `scripts/dsh-runtime-<version>-lock.yaml`.
4. Regenerate `plugins/tocktutor/pnpm-lock.yaml` with exact matching published
   DSH package versions. Preserve its root React link and approved native build
   list.
5. Recalculate the `fetchPnpmDeps` hash in `nix/dsh-runtime-pinned.nix`; a Nix
   build prints the required hash when the old value is replaced temporarily.
6. Run the type, test, build, stage, Web/runtime smoke, package, browser, and Nix
   gates before committing the update.

Rollback is a source-controlled operation: revert the runtime update commit,
remove only generated `.stage` and `.cache/dsh-source/npm-*` directories, then
rebuild and stage. Do not delete or replace Desktop, Web, or TUI data roots or
Profile files; their names and contents remain compatible across this cutover.

Packaging commands:

```sh
pnpm run dist:mac       # macOS full distribution
pnpm run dist:linux     # Linux full distribution
pnpm run dist:win       # Windows full distribution
pnpm run dist:web       # Web-only lightweight distribution
pnpm run dist:tui       # TUI-only terminal distribution
```

Installed launcher evidence:

```sh
pnpm test:launcher:installed
```

This command builds a fresh product and exercises the disposable macOS,
Windows portable tar.gz archive, Debian, and AppImage lanes when run on their
supported hosts. A historical macOS arm64 report recorded unsigned/internal
ad-hoc proof at commit `63a72645` for identity, resources, security, actions,
settings/reinstall, rollback, cleanup, and native Launch Services
second-instance behavior. Hosted run `33295632276` passed historical Windows
portable archive and Linux Debian/AppImage installed smokes at
commit `ed39e301`; run `33301125258` refreshed those historical reports at commit
`455db8ca`. Hosted run `33342761994` passed Linux lanes at commit `63a72645`,
including recovery from a controlled validation failure using the preserved
prior Debian package from run `33301125258`. Those reports were later removed
and the runtime changed. The repository recreation retired those
hosted runs. Historical run [#35339263744](https://github.com/taowang1993/tockteam/actions/runs/35339263744)
checked `a6326d27` using Linux baseline `35337301769`. The historical
Linux package rollback row was workflow-required.

[Run #50957292958](https://github.com/taowang1993/tockteam/actions/runs/50957292958) verified
version `0.1.14` at commit `2b940000`. The [three installed reports](../../scripts/ueli/evidence/)
cover all 27 required checks on macOS arm64 (12), Windows x64 (7) and Linux
x64 (8). The Mac used an ad-hoc signature for internal testing. On Linux,
the test induced a validation failure, reinstalled the Debian package from
[run #50833008344](https://github.com/taowang1993/tockteam/actions/runs/50833008344)
and verified the restored application and settings. Windows Control Panel was unavailable
on the runner. The test verified the confirmation requirement without
requesting administrator privileges. These reports do not prove signing,
notarization, publication, or public distribution. Vendor results are bounded
no-follow scans, not global source-absence proof; upgrade claims require their
own reports. Trusted Raycast compatibility invocation remains macOS-only;
Windows/Linux reports do not claim execution of those commands.

## Data and troubleshooting

Desktop retains the existing internal data directory to preserve state across
the visible-name migration. Web stores data in `~/.tockteam-web` by default.
TUI uses its own `~/.tockteam` root and does not load global plugin configuration
from `~/.dsh`. Configure the DeepSeek API key in Models settings or in `.env`
under the matching DSH data directory.

Default startup recovers missing entries from the matching legacy root:
`Oh-DSH-Desktop` or `Oh-DSH-Desktop-Dev` for Desktop, `~/.oh-dsh-web` for Web,
and `~/.ohdsh` for TUI. Current destination files win and legacy sources remain
untouched. Packaged and development Desktop state stays separate; `~/.dsh`
is never imported automatically. Explicit `--user-data-dir`, `--data`, or
surface home variables skip default-root recovery. Public `DSH_OH_WEB_*` and
`DSH_OH_TUI_*` launch variables are compatibility fallbacks; current TockTeam
variables and command-line flags take precedence.

Recovery records success in a surface-specific `.migrations/*-state-v1.complete`
marker only after the full copy succeeds. An incomplete or broken link prevents
normal initialization: repair the legacy link or resolve the destination conflict,
then retry. Do not delete either root or overwrite current state as a shortcut.
The marker makes completed recovery one-time; later legacy edits are not merged.
Shared default session storage remains a separate, approval-gated migration.

Troubleshooting order:

1. Run `tockteam --help` to confirm the CLI source.
2. Run `tockteam web --help` to inspect options.
3. Run `tockteam tui --help`, then use `tockteam tui --inline` to isolate
   alternate-screen terminal compatibility.
4. Test a random port with `tockteam web --port 0 --no-open`.
5. Confirm that required plugins are both installed and enabled in the Profile.
6. If Desktop does not start, run its bundled `bin/tockteam desktop` in a terminal
   to capture logs.

See [architecture and plugin boundaries](./architecture.md) for upstream
relationships.
