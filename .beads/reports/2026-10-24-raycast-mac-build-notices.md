# Current Mac Build and Package Notices

Current source: `5c9a8a507f672e11a2bacbfa08b64c565ff06429`. Notice fix: `e5e43667`. Finite issues `tockteam-qwzg.7.18`, `.7.18.1` and `.7.19` are verified. The full Tinycast-based macOS goal remains incomplete.

Total confirmed findings: **2**, both fixed; **0 remaining introduced findings** after parent and independent review.

1. **P2 — Quick staging removed terminal-helper executable permission.** Impact: a copied Mac terminal helper could not launch. Affected: `scripts/stage-package-dependencies.mjs` and `scripts/stage-dsh.mjs`. **Fixed and verified:** the existing repair now runs immediately after each private dependency copy and stays shared with full staging. Public copy-boundary RED observed `0644` instead of `0755`; repeat-copy and no-follow-link checks pass. Actual final staging restores both Darwin helpers to `0755` with unchanged bytes. Source dependencies and ordinary files remain untouched by the repair.
2. **P2 — The Desktop npm archive omitted the main third-party notices.** Impact: consumers did not receive the root notice inventory. Affected: `package.json` and `scripts/ueli/desktop-release-contract.json`. **Fixed and verified:** an isolated actual pnpm pack failed before the allowlist change and passes afterward. The current 865-member, 32,615,849-byte npm archive retains exact root LICENSE/notices and all 49 runtime notice-directory files, including 47 notice texts, inventory and provenance. No AppleDouble entries were present.

Two initial root builds reproduced all 205 files. The only change from the prior build was the updated SVG text menu binary. A final build after these fixes retains 204 identical outputs and updates only `dist/release-package.json` to match the notice declaration. All 2,442 recorded final inputs stayed unchanged. Complete stage censuses cover 292,383 entries with no additions/removals; final staging changes only the two helper modes and the Desktop package manifest. Staged Node retains SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

Static checks matched 26 copied plugin files, 46 exact source notices plus one clearly labeled `@nodable/entities@2.1.1` supplemental notice, three bundled artifact identities, and three universal arm64/x86_64 binary headers targeting macOS 12.0. The npm archive contains the exact current menu binary. Archive SHA-256: `8ed2e2b8f9217ec004f832741c92cfd4482c8d212f8e7e271b77f93a1d10809f`.

Final focused verification: **50 tests, 49 passed, one explicit optional source-archive skip, zero failures**; noEmit exited **0**. All three review references were applied by parent and the independent read-only audit. The audit inspected final source, selected output bytes and supplied receipts; it did not rerun tests or inspect the archive itself. Parent performed the actual archive checks.

```sh
.stage/node-runtime/bin/node --test tests/desktop-package-notices.test.ts tests/trusted-raycast-package-contract.test.ts tests/trusted-raycast-can-i-use-package.test.ts tests/launcher-packaged.test.ts tests/release-version.test.ts tests/ueli-package-feasibility.test.ts tests/stage-dsh.test.ts tests/runtime-paths.test.ts tests/launcher-package-dependencies.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

Build/stage commands ran through pinned owned-process boundaries around the existing `scripts/build.mjs` and forced `scripts/stage-dsh.mjs --quick` paths. The [proof](2026-10-24-raycast-mac-build-notices.json) embeds all 25 terminal logs/cleanup receipts, selected current outputs and input pins. Complete large private snapshots remain separately hash-pinned in the proof. One premature build check and one reused static-checker mode mismatch were setup corrections; the first broader notice run also required updating the owning release inventory. They are recorded separately from the two product defects.

No application, helper, native module or extension was executed. No GUI, dependency install, provider/account/Keychain/clipboard/input, user installation or push occurred. All owned verification trees stopped. This proves build/static packaging and notice retention, not broad license clearance, real terminal use, the real-command matrix, current Electron ASAR/installed/native/accessibility or human acceptance. The menu-restoration choice is pending; no policy was inferred. Restart development Electron to use the rebuilt code. The installed app and prior sealed TockTutor packages remain unchanged.
