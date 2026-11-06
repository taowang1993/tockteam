# Native-Only Scene Review

Review disposition: **0 material findings; GO for the finite native-only app check under scope `launcher-packaged-native-scope-01.json` (SHA-256 `2fcfcf068f935ea3b135e0d07a310d80e3da43251372c563250a800d215be6a9`).** This approves only that check, not extension-menu use, native drawing, installation, or the broader acceptance goal.

Reviewed files:

- `scripts/raycast-packaged-desktop-proof.mjs` — 34,518 bytes, SHA-256 `918ef13a7a6e206a424bb1de30ea9cc08bbc5ba5a63edf75737f18e5ffd6a19b`
- `tests/raycast-packaged-desktop-proof.test.ts` — 42,155 bytes, SHA-256 `f5cfc027013da39847f2c88bec1904c3c607af17254330e06d19a1465b42835d`

The selector rejects mixed scenes. The CLI rejects `--native-only` with `--disposable-installed` before reading the package proof or creating the per-run root. Native-only setup creates only the fresh user-data and output directories; it skips command fixtures, `skins.json`, image fixture/server, installs, and screenshots. Each of two sessions executes the pinned ABI 6 before-entry `create`/`close` probe, then checks the app reports no installed or enabled Raycast extension and no owned Raycast child before a clean quit.

The packaged addon implementation supports the no-menu claim for this path: `create` only allocates its controller and callback handles; the native status item and menu are created by `update`, which the probe never calls. The app’s extension-menu owner is lazy, and this fresh-user-data scene has no saved menu entry to restore. No native menu application or drawing is part of the route.

The added tests cover selector exclusivity. They do not directly exercise the CLI rejection of `--native-only` plus `--disposable-installed`; the rejection is visibly before side effects, and this concrete scope supplies neither option combination. Parent-reported focused checks were 46/46 and typecheck exit 0; I did not rerun them, per the read-only review boundary.

All three review references were applied: code simplification, security and hardening, and performance optimization. No meaningful complexity, security, or performance regression was found in this bounded change.
