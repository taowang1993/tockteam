# Command Fixture Retirement

The subtitle, **FilePicker** and **PickDate** fixtures verify cleanup through the child processes they started. Each teardown checks that the observed child emitted `close` and that the existing owner verified its process group had retired. This includes rejected startup frames and replacement commands. The fixtures still exercise the public Manager and preserve their original command inputs and assertions. [Subtitle Fixture](/Users/taowang/projects/tockteam/tests/user-raycast-command-metadata-runtime.test.ts) · [FilePicker Fixture](/Users/taowang/projects/tockteam/tests/user-raycast-form-files.test.ts) · [PickDate Fixture](/Users/taowang/projects/tockteam/tests/user-raycast-pick-date.test.ts)

All **31** focused checks and TypeScript passed. The tests verified **26** child retirements across **23** private fixture directories. The fixture directories and their temporary parent were removed. A source comparison confirmed that all test bodies, command templates and provider bindings stayed byte-for-byte intact. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-owned-command-fixtures.noindex-MaZcm4/focused.tap) · [Verification Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-owned-command-fixtures.noindex-MaZcm4/verification.json)

Review applied the simplification, security and performance references. Confirmed findings in the final change **0**. This closes **.10.5.12.2.1.6**. The broader verification scripts and installed Build Storage acceptance remain open.

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=25000 --test-reporter=tap \
  tests/user-raycast-child-retirement.test.ts \
  tests/user-raycast-command-metadata-runtime.test.ts \
  tests/user-raycast-form-files.test.ts \
  tests/user-raycast-pick-date.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
