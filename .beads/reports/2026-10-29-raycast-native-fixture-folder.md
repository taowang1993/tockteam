# Native Chooser Test Folder

The test now prepares private-fixture.txt in its own private test-files folder. The HTML guide remains one level above it. The picker still opens at the exact approved fixture path, and the exact-path guard still refuses any other selection. This removes the guide from the picker’s initial folder without relaxing acceptance.

```text
native-interaction-scene/
  receipt.html
  test-files/
    private-fixture.txt
```

The public preparation test first failed because both files shared a folder. After the change, the test verifies a separate folder containing only private-fixture.txt and verifies every prepared manifest hash against its actual file. The four-file focused suite passes 35 checks, TypeScript checking passes, and independent review confirmed **0 findings**. The generated Main source compiles.

No native chooser or Electron run was repeated after this fixture-only change. The earlier six actual interactions remain saved in [Native Interaction Results](./2026-10-29-raycast-native-interactions.md), whose strict run remains failed because it retains the rejected guide-file choice. No earlier error, state or false result was cleared. No product code, built output or installed app was changed. Native and whole-goal acceptance remain open.

[Fixture Proof](./2026-10-29-raycast-native-fixture-folder.json), SHA-256 33a3cf9c9fa08176c7b4dfd35e8f5f26c3f11d27d0a2079b53c0a12da6ecdc8c.

Verification commands:

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-native-interaction-proof.test.ts tests/user-raycast-main-display-proof.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-mac-menu.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
