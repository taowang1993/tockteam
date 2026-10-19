# Confirmation Remote and Finder Artwork

Source checkpoint: `e0035fed91eaa50ee9a8e46822446e878603bafa`, based on `ba06d289dd4219acb35b8cbdf70d2b707bef7cad`. Beads: `tockteam-qwzg.8.7.10.3.4`. The full Tinycast macOS objective and its 37-group requirement audit remain incomplete.

Confirmation dialogs now resolve HTTP(S) and `{ fileIcon: absolutePath }` sources through the existing child artwork handshake and the same image collection used by the command document. Primary/fallback and light/dark sources can mix those forms. A single supplied appearance stands in for the other. The selected appearance, mask, tint and independently classified template rendering survive into the existing dialog document; raw source URLs and Finder paths do not become browser resources.

The shared collection now supports a bounded, abortable one-shot read. It retains the union of document and temporary read targets, coalesces shared images, preserves in-flight artwork across document rerenders, and releases only resources no remaining owner needs. The original four-flight, target, metadata, work, retained-byte and deadline limits apply to both uses. Dispatch still requires a committed document target or an active temporary read. Clear, close and cancellation settle waiters, and transient-only artwork cannot publish an empty startup document.

Completed unavailable artwork returns a private literal `null`. The dialog then displays its ordinary question and actions without an image and still requires its owned answer. Public `icon: null`, malformed structured artwork and invalid source normalization without a successful counterpart remain errors. Cancellation is checked before returning an unavailable result. No new fetcher, native helper, runtime, mutation actor or renderer resource capability was added.

## Verification

Final parent verification passed **194/194**, with zero failures, skips or cancellations. It covers all alert tests, the new ten-case lease suite, existing Finder/Markdown resource checks and actual first-party remote/Markdown child cases. Global TypeScript noEmit exits 0. Independent final review ran **69/69** focused checks and a fresh global noEmit, both exit 0. Counts overlap and are not additive.

New public contract/resolver checks failed before implementation, and both later confirmed defects have targeted RED/GREEN records. Five real first-party command cases cover startup Finder artwork, selected-appearance HTTP plus Finder fallback, 404/bad-image optional unavailability, owner closure and a live document sharing the same pending URL with its dialog. Existing fake Desktop checks now explicitly show and answer a no-artwork dialog, while malformed artwork stays rejected and retained for cleanup. The preload test keeps an exact eight-input graph and `electron` as its only external.

Exact final parent command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test \
  --test-concurrency=4 \
  --test-timeout=30000 \
  --test-reporter=spec \
  tests/user-raycast-alert-api.test.ts \
  tests/user-raycast-alert-artwork-channel.test.ts \
  tests/user-raycast-alert-artwork.test.ts \
  tests/user-raycast-alert-choice.test.ts \
  tests/user-raycast-alert-choices-install.test.ts \
  tests/user-raycast-alert-desktop.test.ts \
  tests/user-raycast-alert-document.test.ts \
  tests/user-raycast-alert-image-document.test.ts \
  tests/user-raycast-alert-image-runtime.test.ts \
  tests/user-raycast-alert-image-sources.test.ts \
  tests/user-raycast-alert-main.test.ts \
  tests/user-raycast-alert-options.test.ts \
  tests/user-raycast-alert-owner.test.ts \
  tests/user-raycast-alert-reset.test.ts \
  tests/user-raycast-alert-runtime.test.ts \
  tests/user-raycast-alert-session.test.ts \
  tests/user-raycast-image-resource-leases.test.ts \
  tests/user-raycast-file-icon-resources.test.ts \
  tests/user-raycast-markdown-image-resources.test.ts \
  tests/user-raycast-remote-images-child.test.ts \
  tests/user-raycast-markdown-images-child.test.ts

NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

All 13 final source/test hashes match the frozen snapshot. Baseline 522 pins and the pinned Tinycast reference hash matched before save; only the owned paths are refreshed, adding three test pins. No Tinycast code or artwork was copied.

## Confirmed Findings

**Total confirmed introduced findings: 2. Fixed before save: 2. Unresolved confirmed findings: 0.** Parent and independent reviewer applied all three required simplification, security/hardening and performance references.

1. **P2 — A temporary read could start an uncommitted document image.** In `src/user-raycast-markdown-image-resources.ts`, the initial read implementation pumped prepared document targets before their frame committed. **Fixed** with dispatch admission based on committed document keys or active reads. **Verified** by a public pool RED showing `Uncommitted.app` before commit, followed by GREEN proving only the question starts first and the document starts after commit.

2. **P2 — Invalid normalization could disappear into optional unavailability.** In `src/user-raycast-alert-artwork.ts`, an unsupported source plus a 404 counterpart returned `null`. **Fixed** by retaining the rejected normalization and throwing the existing generic artwork error if no candidate succeeds. **Verified** by the reviewer’s finding, parent mixed-source RED, and both failure directions plus both successful counterpart checks in final GREEN.

Three setup corrections are separate from those findings: old negatives for now-valid single appearances, the old preload dependency list, and assertions that ignored existing themed tint conversion. A metadata-overflow fixture was also resized to exceed the actual remaining allowance; production limits stayed unchanged. Intermediate failed receipts remain in the JSON proof.

## Cleanup and Open Gates

The one-shot current-turn audit records **52 parent-checked wrapper/group identities returning ESRCH** and **138 absent fixture roots**. Twelve Markdown roots have no original device/inode metadata. The helper checked four runtime-run inventories with `ps` and observed no listed processes; this is not an ESRCH claim. The independent reviewer observed ESRCH for its four wrapper/group identities. Child teardown assertions are preserved from their contemporaneous logs. Those child/helper/independent IDs and all prior checkpoint PIDs were not re-probed. A complete descendant PID journal was not captured.

No actual Finder icon query, browser/Electron GUI or screenshot, native/account/clipboard/Keychain/input interaction, product build/stage/install, third-party command execution or push occurred. Runtime evidence uses private first-party fixture builds, fake native adapters and owned loopback servers. The supported display guard is unavailable here; no physical display inventory or alternate launch was attempted. Restart Electron after a later permitted build/install to see the change. Native menu artwork, real native/platform fidelity, browser paint/accessibility, installed command coverage, human acceptance and the full requirement audit remain open.

Proof: `.beads/reports/2026-10-19-raycast-alert-image-sources.json`.
