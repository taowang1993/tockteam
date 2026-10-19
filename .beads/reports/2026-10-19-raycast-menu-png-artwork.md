# PNG Menu Artwork Source

Source checkpoint: `b5d3cc43119e81a7888df8340f461940d4582f27`, based on `13846500efab676ec27221a4eaf20941eca5f892`. Beads: `tockteam-qwzg.8.7.10.3.5`. The full Tinycast macOS implementation and its 37-group audit remain incomplete.

Menu buttons, items and submenus now normalize ImageLike inputs through the existing command-owned image collection. HTTP(S) PNGs and Finder icons share reads with the other image surfaces, preserve separate light/dark primary and fallback resources, and keep raw URLs and paths out of Host/native/saved artwork. Existing named symbols retain their old mapping. Pending images keep the command alive without disabling its actions; settled root artwork can be restored without running extension code.

The original public-AppKit in-process module now uses ABI 4 and accepts closed PNG artwork descriptors. Before Mac image decoding, source code checks the full PNG container and CRCs, strips nonessential metadata/animation, limits each static PNG to 64 KiB and 256×256 pixels, and limits a snapshot to 256 KiB of encoded custom artwork and 1,048,576 total declared pixels. Optional images beyond those budgets are omitted while text and actions remain. Native source selects an appearance while drawing, supports fallback/template/tint/mask data, and composites into an owned 32×32 bitmap. Existing tracking/deferred publication, queues, action identities and cleanup are preserved. Native drawing itself was not exercised.

Saved state retains the version-one envelope and old three-field buttons, with closed optional resolved icon fields. Its 1 MiB aggregate limit is unchanged. Loading keeps the previous saved button. Only a new button update exceeding byte capacity is skipped; validation, record limits, ancestry, identity and publication failures still raise errors and preserve existing data.

This leaf is PNG-only. SVG, JPEG, GIF and WebP native artwork remain omitted and require further implementation/verification. PNG ancillary color metadata and animation are removed. Full image fidelity is not established. Native menus follow AppKit light/dark appearance; explicit tint values use the shared resolver against Original light/dark tokens. This is not proof of Raycast pixel parity.

## Verification

Final parent checks passed **239/239**: 234 menu/image/ownership cases plus five disjoint shared-state boundary cases. All had zero failures, skips or cancellations. Independent review passed **66/66** and global TypeScript noEmit; parent global noEmit also exited 0. Counts overlap. All 20 frozen source/test hashes matched before and after. All **530** current ledger pins and the Tinycast reference hash match; all 37 requirement IDs remain unique.

The public SDK regression failed first because menu icon data disappeared. The native-boundary regression then failed because no artwork descriptor was projected. Both passed after their respective changes. Two real first-party menu commands cover shared HTTP/Finder reads, pending work beyond the 100 ms idle delay, saved root artwork, failed remote fallback, action callbacks and runtime retirement. The original universal bridge compiles privately and refuses creation outside an existing Desktop app. This does not exercise AppKit decoding or drawing.

Exact final verification commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-png-final-20261019-b --test --test-concurrency=1 tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-image-contract.test.ts tests/user-raycast-menu-image-runtime.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-action-keys.test.ts tests/user-raycast-menu-build.test.ts tests/user-raycast-menu-idle-main.test.ts tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-menu-prepared-main.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-projection.test.ts tests/user-raycast-menu-event.test.ts tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-desktop-menus.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-menu.test.ts tests/user-raycast-build.test.ts tests/user-raycast-file-icon-reader.test.ts tests/user-raycast-file-icon-images.test.ts tests/user-raycast-file-icon-channel.test.ts tests/user-raycast-file-icon-resources.test.ts tests/user-raycast-image-resource-fallback.test.ts tests/user-raycast-image-resource-fallback-core.test.ts tests/user-raycast-image-resource-leases.test.ts tests/user-raycast-remote-image-packets.test.ts tests/user-raycast-remote-images-child.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-png-shared-state-20261019 --test tests/user-raycast-no-view-refresh-state-boundaries.test.ts

.stage/node-runtime/bin/node node_modules/typescript/lib/tsc.js --noEmit
```

Independent commands and earlier RED/GREEN records are preserved in the JSON proof. Helper setup failures and an already-green concurrent test are separate from product findings.

## Confirmed Findings

**Total confirmed introduced findings: 1. Fixed before save: 1. Unresolved confirmed findings: 0.** Parent and independent reviewer applied the Code Simplification, Security and Hardening, and Performance Optimization references.

1. **P2 — Optional artwork could exhaust saved-state capacity.** In `src/user-raycast-install.ts` and `src/user-raycast-command-state.ts`, saving a valid resolved icon could push derived menu state over 1 MiB and raise an update error. **Fixed** by preserving the prior state only for aggregate-byte overflow during a button save. **Verified** by a targeted RED/GREEN check showing that the previous file remains byte-identical, plus existing strict quota/ownership and other-consumer state regressions.

A missing-IHDR probe exposed a private-helper validation inconsistency. The Host already rejected it before both production projector entry points, so it was not a reachable menu failure or a second product finding. The projector now independently requires the same raster header; the added negative check passed after its intended private-helper RED.

## Cleanup and Open Gates

Current-turn one-shot audits recorded eight parent wrapper/group identities returning ESRCH and 136 absent logged fixture roots with their original device/inode metadata. Contemporaneous child teardown assertions remain in the proof. The independent reviewer recorded four wrapper/group ESRCH checks and two absent logged roots. Those independent, child and helper PIDs were not re-probed. This is not a complete inventory of every fixture or a full descendant PID journal.

No actual Finder query, native image decode/draw or menu interaction, browser/Electron GUI/screenshot, product build/stage/install, third-party selected command, account/clipboard/Keychain/input effect or push occurred. The supported display guard is not exposed here; no physical display inventory or alternate launch was attempted. Restart Electron after a later permitted build/install to see the UX change.

The full objective stays open: remaining native image formats, actual Mac appearance/tracking/accessibility, guarded Desktop screenshots, installed command coverage and human acceptance are still required. Proof: `.beads/reports/2026-10-19-raycast-menu-png-artwork.json`.
