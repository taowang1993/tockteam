# Native Mac Menu Readback

The actual production Mac menu module passes native object readback and all **15 locally constructed key-event cases** in an owned Electron 42.3.0 process. The source checkpoint is `4d7e68dc`; its bundled input pins and native binary remain identical after the later launcher fixes. Beads: `tockteam-qwzg.8.14.2.1.1`.

**Total confirmed introduced findings: 0.** Parent review applied all three required references: code simplification, security and performance. The separate verification-only AppKit observer never ships in the product and never posts global input. It observes this process's public status-item creation/removal, reads actual menu properties, and calls the owned menu's key-equivalent method with local events.

The native rows verify title, tooltip, image presence, measured status-item length, attached menu, disabled automatic item enabling, nested rows, Option alternate flags and modifier masks. Command-K, its Option alternate, Return, Backspace, Forward Delete, Tab, Escape, Home, End, Page Up, Page Down and four arrow keys each deliver exactly one expected typed Host action. AppKit normalizes Backspace and Forward Delete successfully; no speculative product key mapping change was made.

An invalid native replacement preserves the existing menu. A valid replacement updates the existing status item and its rows. Close removes the actual item, hides its native window, blocks retained-menu callbacks, and restores the observer's original AppKit methods. The retained status item's `visible` intention flag is not treated as proof that its window remains visible.

The final owned run stopped **all eight observed actors**, with **4,660 protected files**, including **205 build outputs**, unchanged. No SecurityAgent or renderer error occurred. The exact native binary SHA-256 is `e0a89dccf41e659df5aabf1c605f1710919f21b71615fd9b1cb16f24685930d1`; the later signed private package contains the same bytes. This equality is static evidence, not a claim that this run loaded the module inside that packaged app.

The selected final source checks pass **96/96**, with noEmit exit 0. They overlap earlier focused checks. The proving native command was:

```sh
.stage/node-runtime/bin/node scripts/user-raycast-main-display-proof.mjs --scene native-menu --main-display-authorized --authorization-text 'You can use the main display.' --authorization-date 2026-10-26 --playwright-module /Users/taowang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json
```

The [allowlisted screenshot](2026-10-26-raycast-native-menu/native-menu-checks.png) is a factual results page, not a photograph of an open native menu. It checks 1512 × 949 CSS pixels, DPR 2, 3024 × 1898 PNG pixels, built-in dark appearance, no skin and no renderer Node access. Publication occurred exclusively after cleanup, with the proof linked last. [Machine-readable proof](2026-10-26-raycast-native-menu/proof.json), SHA-256 `1936faf02ad0372dde16fa13c3317c78e294a4c544e95f709ced11e63d0aaf39`, includes the native results and supervision reference. Raw private process output is represented by its hash instead of being published.

The later signed private app separately loads this exact module and constructs/closes an unused controller in two actual Main-process sessions; see the [signed loading report](2026-10-26-raycast-action-visibility.md). No native snapshot is applied in that check, so it adds load/constructor evidence without promoting this earlier local-event run into packaged menu interaction proof.

The directly approved main display supersedes the historical extended-display restriction. These checks do not establish popup appearance, tracking, mouse or physical keyboard behavior, anchoring, accessibility, contrast, provider/native effects, installed-app or human acceptance. Parent menu, release and full-goal issues remain open. No user app/profile, Keychain, account or installed app changed; no push occurred.
