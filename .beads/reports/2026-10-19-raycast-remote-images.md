# General Remote Browser Images

Saved implementation `852432fff3e77bbd149829b42ce2c937d940a7b0` and test maintenance `8bfdec1e` over `6506f893`. This advances `tockteam-qwzg.8.7.10.3.1`; the full image parent and 37-group compatibility goal remain open.

Normal HTTP(S) ImageLike sources now load in Grid artwork and shared browser item icons, including List/accessories/actions/Detail metadata/filter choices/Form choices/empty states. Each light/dark primary and fallback can independently contain ready, validated image data or a loading/unavailable state. The browser receives no remote address or local path through these image fields. Existing tint, masks, built-in artwork and local-only behavior remain supported.

The approved command child reuses its existing Markdown image resource pool. Identical targets share work across Markdown and general artwork. Replaced targets and closed owners cancel outstanding requests; late responses cannot publish for a retired resource. A command can still preload images belonging to rows that remain in its projection, even when a different row is selected.

The shared limits remain 64 KiB per image, 256 KiB of cumulative admitted body processing and retained image data, four concurrent fetches, five manual redirects, and a 15-second deadline including queued work. Private target metadata additionally has a 256-distinct-target and 256 KiB UTF-8 key allowance. Ordinary text/actions reserve the projection allowance first; artwork that cannot fit is omitted or marked unavailable. A wholly omitted image packet starts no download. These logical/application limits do not establish exact wire-transfer or resident-memory ceilings.

Valid HTTP(S) redirects may cross origins. Credential-bearing and unsupported-protocol destinations are rejected by the existing URL rules. No private-address or hostname allowlist is claimed; approved extension programs remain trusted local code.

Final parent verification passed **16/16 focused**, **151/151 related**, and **global tsc --noEmit exit 0**. Independent verification passed **64/64**, then **1/1** after strengthening the final omission assertion, and a fresh global type check. All **19 frozen hashes** matched. Counts overlap and are not additive. The final omission test executes the retained action, waits for its owned loopback round trip and outcome, then verifies that only the barrier was requested. Earlier immediate request-log absence alone was weaker evidence.

Exact parent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-remote-images-final-focused3-20261019 --test --test-concurrency=2 --test-timeout=30000 --test-reporter=spec tests/user-raycast-remote-image-packets.test.ts tests/user-raycast-remote-images-child.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-remote-images-final-related-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts tests/user-raycast-list-images.test.ts tests/user-raycast-detail-images-renderer.test.ts tests/user-raycast-markdown-image-resources.test.ts tests/user-raycast-markdown-images.test.ts tests/user-raycast-markdown-images-child.test.ts tests/user-raycast-action-images-child.test.ts tests/user-raycast-dropdown-images-child.test.ts tests/user-raycast-empty-images-child.test.ts tests/user-raycast-action-images.test.ts tests/user-raycast-dropdown-images-renderer.test.ts tests/user-raycast-empty-images-renderer.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-detail-renderer.test.ts tests/user-raycast-dropdown-image-boundaries.test.ts tests/user-raycast-form-choice-image-boundaries.test.ts tests/user-raycast-empty-image-boundaries.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-remote-images-final-types3-20261019 node_modules/typescript/bin/tsc --noEmit
```

The public child RED reproduced the previous unsupported-Grid-protocol rejection; packet RED rejected a pending dark appearance. Final first-party tests use two owned loopback servers and cover deduplication, cross-origin success, HTTP/credential-redirect failure, replacement/close cancellation, private-field forgery, per-appearance local fallback, target/data/presentation allowances and readable text/actions. Shared resource unit checks cover deadlines, abort-ignoring late replies, concurrency, redirects, body limits and budget recovery. DOM checks establish structure/state/labels, not actual image decode or paint.

The initial related run was 44/68, with 24 existing global-alert selector failures. A baseline `6506f893` loader reproduced the same hidden Settings alert match. Test-only unhidden-alert scoping fixes those assertions while preserving product/accessibility behavior. Obsolete public HTTP rejection fixtures now use unsupported FTP; forged Host/browser raw HTTP image sources remain rejected. Earlier redirect fixtures incorrectly assumed cross-origin denial and used an external placeholder; those historical attempts do not prove loopback-only activity. Final tests correct that setup. Type checks also caught a source type-predicate narrowing error and a test-helper timeout signature mismatch; final checks pass after both corrections. Two historical helper terminal codes remain unavailable and are recorded as null rather than inferred from counts.

**Total confirmed introduced findings: 0.** Parent and independent reviews applied all three required simplification, security and performance references. The earlier suspected presentation-URL leak was withdrawn after checking the actual source-key map. Metadata and omitted-work limits were reviewed and tested before save.

The one-time audit preserved **30 receipts**, checked **294 recorded parent process identities/groups with ESRCH**, and found **106 journaled fixture roots absent**. Six independent receipts had already been checked by the reviewer and were not probed again. Prior saved checkpoint PIDs were not revisited. Complete descendant PID journaling was not captured; no GUI process was started.

All **515 current source pins**, the pinned Tinycast reference hash and **37 unique requirement IDs** match. Completion and requirement-audit flags remain false.

Finder file icons, remote confirmation artwork and native-menu remote artwork remain source work. Actual browser geometry/paint/accessibility and screenshots, native/Electron/signed/installed composition, real commands and human/full-scope acceptance remain open. The supported extended-display guard and owned CDP are not exposed in this chat; no physical-display inventory or browser/raw/headless/external-runner/user-app workaround occurred. No full-root test, product build/stage/install, installed smoke, third-party command execution, native/account/clipboard/Keychain/OS-input effect or push occurred. The installed app is unchanged; after a later permitted build/install, start or restart Electron to see the UX change.

Companion proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-19-raycast-remote-images.json
```
