# Keep Unused UI Tables Out of Child Bundles

The source fix in commit `3f86e399a1162ba5dc47edd4674ef63a8b1db9cb` removes unused shortcut and tint lookup initialization from all three trusted child bundles. The actual static rebuild saved **5,558 bytes** across the three children. Public settings keys and the focused shortcut/tint behavior checks pass.

This completes the finite byte-verification scope of `tockteam-qwzg.10.5.12.3`. The Mac app/storage parent and the full Raycast goal remain open.

## Source Change

The two settings modules mark locally constructed Maps, Sets, frozen values and mapping calls as pure. `SPECIAL_KEYS` uses a pure IIFE around its unchanged initializer because the spread iterator kept that Map alive with individual call annotations alone. The final source change includes that extra private call; it is not only comments. Table contents, public settings strings, exports and validator function bodies are unchanged.

The primary test bundles only the two public settings-name exports, evaluates their values in a bounded VM, and then limits each real source module to 128 emitted bytes. It uses the actual esbuild `stop` export for cleanup. The same 2,468-byte test was used throughout the genuine regression cycle.

| Stage | Test Result | Bundle Bytes | Shortcut Module Bytes | Appearance Module Bytes |
| --- | --- | ---: | ---: | ---: |
| Original Source | 0/1 | 3,401 | 1,223 | 903 |
| Incomplete First Fix | 0/1 | 2,233 | 874 | 84 |
| Final Fix | 1/1 | 1,434 | 75 | 84 |

Both settings-value checks ran before the first size assertion in each attempt. The original and incomplete-fix attempts failed the shortcut-module budget, so their second size assertion was not reached. The tiny probe saved 1,967 bytes; the full child sizes below are a separate observation.

The final focused gate passed **27/27 tests** across six explicit files, with no skip, cancellation or todo. TypeScript `--noEmit` exited 0. The final source review applied all three review references and found 0 current/product findings. See [Source Quality](source/launcher-settings-bundle-source-quality-01.json) and [Source Review](source/launcher-settings-bundle-tables-source-review-01.json).

## Actual Child Outputs

The isolated build used the existing static builder, exact reviewed archives, Node 24.20.0 and esbuild 0.25.12 at the committed source head. It compiled the three packages serially in a fresh private folder.

| Child | Baseline Bytes | Rebuilt Bytes | Bytes Saved |
| --- | ---: | ---: | ---: |
| Google Translate | 425,603 | 423,777 | 1,826 |
| Kaomoji Search | 339,801 | 337,975 | 1,826 |
| Can I Use | 267,237 | 265,331 | 1,906 |
| Total | 1,032,641 | 1,027,083 | 5,558 |

All three outputs passed static identity admission. The admitted archive, resolution module and PNG asset bytes stayed equal to their baselines. Only `childSha256` and the corresponding `metadataSha256` changed in the build identities; command, extension ID, React/reconciler versions, projection hash and other identity fields remained equal.

The six unwanted declarations—`SHIFTED_KEYS`, `BASE_KEYS`, `SPECIAL_KEYS`, `tintRows`, `LAUNCHER_EXTENSION_TINTS` and `tintIds`—are absent from each rebuilt child. Google Translate and Kaomoji retain the exact command-shortcut, extension-appearance and show-installed-command settings declarations. Their earlier bundle increases also contained required settings integration, so removing all of the earlier 2,441-byte increase would have been the wrong acceptance target.

Root read all three saved diffs. They contain only the unused initializer deletions and, for Can I Use, removal of the now-empty module comments/spacing. Can I Use returned to its earlier 265,331-byte child hash `152e1305b4f760291d0386fc57ff816efaa536f6666b114f6b9eaf065a433d54`.

See [Build Result](build/result.json), [Google Translate Diff](build/google-translate.diff), [Kaomoji Diff](build/kaomoji-search.diff) and [Can I Use Diff](build/can-i-use.diff).

## Invocation and Cleanup Evidence

One earlier Node invocation stopped at the environment guard because an additional host variable, `__CF_USER_TEXT_ENCODING`, was present. It created no profile folder, imported no compiler/builder and performed no extraction or child build. Its terminal native return is preserved. A metadata-only probe and new source review verified the exact explicitly supplied nine-key environment for a fresh profile; the failed invocation was not replayed.

The successful profile ran once and returned exit 0. It recorded three successful synchronous tar calls and one actual compiler service. The compiler's exit and close both had code 0 and no termination signal; all three stdio streams closed, pending build work settled, and its process group was empty before retirement. There were 0 native-addon attempts, 0 compiler stderr bytes and no recorded failures. No retired actor was queried afterward.

The creator removed its fresh per-process extraction workspace. The outer caller removed only its pinned empty temporary directory after settlement and retirement. The three compiled package directories were deliberately retained as static outputs. Source/input and 15 baseline-package file pins matched at all six recorded phases, including after the saved diffs.

The input registry covers 793 tracked source/build files totaling 18,013,760 bytes, the three admitted archives, runtime and compiler pins. Each metadata file retains the normal 65,536-byte cap. Source-only launch review found three private-tooling lifecycle issues in earlier drafts; all were corrected before any compiler launch. Those drafts and reviews are preserved. They are not product defects or observed build failures.

## Verification Limits

The generated extension bundles were inspected as data and were never executed. The caller used private output paths and invoked no root product build, staging, package installation, app or GUI launch. Its measured unchanged baseline is the 15 package files plus the declared input registry; this is not a fresh full-tree audit of all application or stage files.

Synchronous tar completion does not expose a tar PID. The 180-second deadline is cooperative during synchronous I/O, with guards before success. The registry is not a complete dynamic dependency closure and does not establish general package-origin authentication. Failure and interruption cleanup branches received source review; this successful run does not execute every negative branch.

Latency, the saved-menu 735.324ms comparison, full setup, native/UI fidelity, installed acceptance and the full 37-group/131-clause goal with exactly three exclusions plus the approved extras remain unverified/open. The compatibility ledger is unchanged.
