# Finder Icon Reader Foundation

Saved `8f2366bb261dfd112148b72d5dc505d59673e25e` over `f444bd93`, advancing `tockteam-qwzg.8.7.10.3.2`. This is the private Desktop reader/helper foundation. Connecting it to ImageLike, the command image pool, browser, confirmations and native menus remains unfinished; the full image parent and 37-group goal stay open.

The existing read-only macOS application helper now accepts a closed `{kind: 'file-icon', path}` request. Its source uses public [NSWorkspace icon lookup](https://developer.apple.com/documentation/appkit/nsworkspace/icon(forfile:)) and [bitmap PNG representation](https://developer.apple.com/documentation/appkit/nsbitmapimagerep/representation(using:properties:)), drawing a fixed 64 × 64 bitmap. It requests the named document or bundle's Finder artwork instead of decoding that path as an image. No new helper/runtime is introduced.

The Desktop reader preserves exact admitted path spelling, including Unicode and the root folder, while rejecting relative paths, empty/dot/traversal components, NUL, invalid Unicode and more than 4096 UTF-8 bytes. It performs no `realpath` or filesystem canonicalization. Current-owner and abort checks run before admission, before queued native dispatch and after awaiting the reply. Close retains and drains the existing helper custody. Errors contain no supplied path/provider details.

Only a closed, canonical PNG data result is returned. The decoded allowance is 32 KiB, with exactly 64 × 64 declared dimensions; the existing 64 KiB helper wire, eight-query bound and five-second helper deadline remain. Full chunk lengths, CRC32, IHDR methods/depth/type, palette placement, contiguous nonempty IDAT and exact terminal IEND are checked. These are container checks; decompressed pixels, native output interoperability and actual paint are unverified. Fixed geometry/bytes and a process deadline do not establish exact resident-memory or CPU ceilings for NSWorkspace's internal work.

Final parent and independent verification each passed **24/24**, and both global no-emit type checks exited **0**. An isolated universal arm64/x86_64 native compile and six malformed-input refusals passed **1/1**. It performed no actual icon query. All **five frozen source/test hashes** matched. Counts overlap and are not additive.

Exact parent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-file-icon-reader-focused-final-20261019 --test --test-concurrency=2 --test-timeout=30000 --test-reporter=spec tests/user-raycast-file-icon-reader.test.ts tests/user-raycast-application-helper.test.ts tests/user-raycast-preference-application-reader.test.ts tests/user-raycast-application-lookup-contract.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-file-icon-reader-native-compile-20261019 --test --test-timeout=90000 --test-reporter=spec tests/user-raycast-applications-build.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-file-icon-reader-types-final-20261019 node_modules/typescript/bin/tsc --noEmit
```

**Total confirmed introduced findings: 1; fixed: 1; unresolved: 0.** Parent and independent reviews applied all three simplification, security and performance references.

1. **P2 — The initial helper reply validator accepted a PNG without image data or a correct checksum.** Affected path: `src/user-raycast-file-icon.ts`. The generic image MIME check alone admitted an IHDR/IEND-only container or corrupt chunk CRC. **Fixed before save** with the bounded complete chunk checks above. A public Desktop reader test failed with “Missing expected rejection” before the fix and passed afterward. Final vectors reject missing data, bad CRC, bad ordering/lengths/high-bit names and duplicate/trailing endings, while accepting split IDAT, metadata and the exact 32768-byte allowance.

The initial missing-method RED was valid. The helper's later nominal “red-b” passed 8/8 because malformed strings were mistakenly supplied outside `{source}` wrappers; that run proves no PNG-parser rejection. Parent corrected the fixtures, added the genuine missing-IDAT RED and finished the final vectors. Two intermediate test-only type errors were corrected. A suspected root-path mismatch was withdrawn after confirming the explicit `/` exception; it is not counted as a finding.

The one-time audit retained **12 receipts**, checked **36 recorded parent process identities/groups with ESRCH**, and found the **one journaled compiler fixture root absent**. Two independent receipts were already checked by the reviewer and were not probed again. The compiler fixture did not record dev/ino; complete descendant PID journaling was not captured. Prior saved checkpoint PIDs were not revisited.

All **517 source pins**, the pinned Tinycast reference and **37 unique requirement IDs** match. Completion and requirement-audit flags remain false. No actual Finder/AppKit icon query, GUI/screenshot, physical-display inventory, product build/stage/install, installed smoke, third-party command, account/clipboard/Keychain/OS-input effect or push occurred. The installed app is unchanged. Start or restart Electron after a later permitted build/install to see completed UI integration.

Companion proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-19-raycast-file-icon-reader.json
```
