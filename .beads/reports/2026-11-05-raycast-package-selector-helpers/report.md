# Packaging Selector Helper Correspondence

Two previously unexamined app-builder-lib 26.15.3 helpers now have matching official archive and local full-range SHA-256 observations. This finite result supports the next runtime-selection analysis. The replacement application is unbuilt and the full Raycast goal remains incomplete.

| Helper | Bytes | SHA-256 |
| --- | ---: | --- |
| out/fileMatcher.js | 13010 | fb3f2039238d502a84eb1a465c77e14115d79c64d0069a30dc6cd65409e28c10 |
| out/util/filter.js | 2781 | 5efd510c03bcc309fb4e0d72987e0772138a256728b80040f1fbfdda85997761 |

The first archive pass read exactly two distinct members totaling 15,791 bytes from the previously sealed artifact. Each read used a separate read-only archive FD and a fresh empty working directory; stdout was retained as data. The caller independently checked both saved bodies and four native streams. No archive filesystem extraction or module evaluation occurred.

The first local pass captured both full seven-field file identities after eight known-parent guards and before any body read. Two closed full-range calls through the unchanged reader matched the two expected archive hashes. The caller and parent independently joined result metadata and native receipts. The generic source-pin digest claim remains false; the separate relative correspondence claim applies only to these two helpers.

Root and the independent reviewer found zero material issues across code simplification, security and hardening, and performance optimization before each pass and in metadata-only post reviews. Completed source passes and tests were not replayed. The model's original factoryHashes field contains source text; the separately retained correction record supplies the actual factory hashes. The original record is preserved.

FileMatcher uses dot-inclusive patterns and sends extra-resource copying through builder-util.copyDir. Its filter can use stat.moduleFullFilePath in place of the source-relative path. Binding the copier and walker behavior is therefore still necessary before claiming that the conservative runtime prefix inventory is the effective packaging selection.

The source byte caps and 60/20-second acceptance windows do not establish worst-case runtime, compressed archive bytes, peak heap, provenance or atomicity. Full tool payload/import closure, runtime body hashing/copying, destination and lifecycle admission, package execution and owner approval remain open. The 735.324 ms pause and failed 512 MiB memory floor remain open; neither was retried. Product source, stage, existing app and installed app are unchanged.
