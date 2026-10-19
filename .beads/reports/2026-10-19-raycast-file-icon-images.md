# Finder Icons in Browser ImageLike Components

Source checkpoint: `1b9a23fbd2c148f6c06e57ecdfdebd9de601196d`, based on `dec1eeb4722781bb29f692b11a0b4e898ff2c225`. Beads: `tockteam-qwzg.8.7.10.3.3`. Full Tinycast macOS scope remains incomplete across the existing 37 requirement groups; goal and requirement audit remain open.

The public `{ fileIcon: absolutePath }` form now reaches Grid content, List leading icons/accessories, Grid accessories, actions, collection dropdowns, Form choices, Detail metadata and EmptyView images through the existing image collection. Light/dark sources and fallbacks can mix Finder artwork and ordinary sources; tint, mask and tooltip still use existing presentation fields. The fileIcon source path stays in the trusted child/Desktop read exchange. Host/browser projections contain only validated image data or bounded loading/unavailable states.

The implementation reuses the application-read channel, its eight pending slots, Main’s original owner/window/quit/proof checks and the saved native reader. Per-resource cancellation sends the existing owned cancellation frame. The shared image collection retains four flights, target/text/frame/work/retained limits and current-resource identity checks. Work begins after the ordinary packet admits the optional image; a presentation omitted under text pressure makes no Desktop icon request. No new helper, runtime, mutation lane, renderer path capability or external dependency was added.

## Verification

Public behavior failed before implementation: selected first-party Grid/List child input produced “Invalid or unsupported Grid image” and made zero Desktop reads; channel red2 rejected the new closed request. Final parent checks pass **143/143 related**, **15/15 actual first-party child image cases**, and **4/4 complete Main binding cases**. Global TypeScript noEmit exits 0. Independent review passes **21/21 image/resource/channel** and **4/4 complete Main**; the earlier selected Main 1/1 overlaps. Counts from earlier focused selections overlap these runs and are not additive.

The final checks cover shared path deduplication across all listed components; malformed PNG refusal and local fallback; request retirement and late settlement; pre-dispatch omission; four shared HTTP/Finder flights; ignored-abort deadlines; encoded work/retained limits and recovery after retirement; synchronous send/reply/abort races; shared app-read saturation; and the actual Main binding with the real first-party reader plus a fake native adapter.

Exact final commands (full arguments and per-run input/log hashes are also in the JSON proof):

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test \
  --test-concurrency=4 \
  --test-timeout=30000 \
  --test-reporter=spec \
  tests/user-raycast-file-icon-images.test.ts \
  tests/user-raycast-file-icon-resources.test.ts \
  tests/user-raycast-file-icon-channel.test.ts \
  tests/user-raycast-file-icon-reader.test.ts \
  tests/user-raycast-grid-content.test.ts \
  tests/user-raycast-grid-images.test.ts \
  tests/user-raycast-list-images.test.ts \
  tests/user-raycast-list-accessories.test.ts \
  tests/user-raycast-grid-accessory.test.ts \
  tests/user-raycast-markdown-image-resources.test.ts \
  tests/user-raycast-markdown-images-child.test.ts \
  tests/user-raycast-application-lookup-child.test.ts \
  tests/user-raycast-application-helper.test.ts \
  tests/user-raycast-preference-application-reader.test.ts \
  tests/user-raycast-alert-artwork-channel.test.ts \
  tests/user-raycast-window-channel.test.ts \
  tests/user-raycast-preferences-open-channel.test.ts \
  tests/user-raycast-command-launch-channel.test.ts

NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test \
  --test-concurrency=1 \
  --test-timeout=30000 \
  --test-reporter=spec \
  tests/user-raycast-remote-images-child.test.ts

NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test \
  --test-timeout=30000 \
  --test-reporter=spec \
  tests/user-raycast-native-applications-main.test.ts

NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  node_modules/typescript/bin/tsc \
  --noEmit
```

The final 20 source/test hashes match the frozen manifest. The pinned Tinycast behavior reference hash matches; no Tinycast code or artwork was copied. Baseline 517 pins matched before this save; only the 20 owned source/test paths are refreshed, adding five new pins.

## Confirmed Findings

**Total confirmed introduced findings: 1. Fixed before save: 1. Unresolved confirmed findings: 0.** Parent and independent reviewer applied all three required simplification, security/hardening and performance references; independent final review found no additional issue.

1. **P2 — Finder artwork was dropped in accessories.** In `src/user-raycast-list-accessories.ts`, the initial integration checked only `iconLight`/`iconDark`, so private Finder inputs disappeared in List/Grid accessories. **Fixed** by reusing `hasUserRaycastItemIcon`. **Verified** by the direct normalization case and the actual-child accessory failure followed by final 15/15 GREEN.

Test corrections are separate from that finding: the reply fixture’s default PNG masked an explicit undefined vector; one asynchronous assertion needed its condition barrier; an initial queue expectation ignored existing live 64 KiB reservations; a now-valid absolute-path negative needed an invalid relative path; and an old Main fixture omitted its existing quit flag. The nonmatching parent name-pattern run is explicitly excluded from feature GREEN. The JSON proof retains failed/intermediate receipts rather than replacing them with final counts.

## Cleanup and Open Gates

Two one-shot current-turn parent audits cover 26 runner receipts, **52 wrapper/group identities returning ESRCH**, and **43 absent fixture roots** with recorded original device/inode. Child finally assertions record their stopped groups. The independent reviewer checked its six wrapper/group identities and final hashes; the parent did not re-probe those IDs. Prior remote-image, native-reader and older checkpoint PIDs were not revisited. A complete descendant PID journal was not captured.

No actual Finder icon query, browser/Electron GUI, screenshot, native input, account/clipboard/Keychain interaction, product build/stage/install or push occurred. Private first-party fixture builds and owned loopback image/action servers are the runtime evidence. The supported display guard is unavailable in this thread; that is not a physical display inventory or a product bug. Current code needs a later permitted build/install before restarting Electron can show it. Actual decode/paint, native/platform fidelity, accessibility, confirmation/native-menu artwork, final installed/real-command/human checks and the full 37-group audit remain open.

Proof: `.beads/reports/2026-10-19-raycast-file-icon-images.json`.
