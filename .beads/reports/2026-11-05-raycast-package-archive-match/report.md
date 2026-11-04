# Selected Packaging Tool Archive Comparison

Against input HEAD 7ab8037b077e72803d109502a9a97f8b73da937b, the twenty previously observed packaging-tool files matched the selected members of the two exact NPM 26.15.3 archives. The comparison returned terminal status 0. This establishes correspondence to the saved registry metadata digests for these files.

- Selected files: 20, totaling 233,375 bytes.
- Archive acquisition: 1,332,733 bytes across two new private data files. Each streamed SHA-512 matched its pinned NPM SRI before member reads.
- Comparison: 21 successful system-reader calls (one version probe and twenty member reads), exact byte comparisons, and SHA-256 checks. Four controller and two parent full-range archive SHA-256 receipts were closed and matched their expected values.
- Original installed tool files were not read again. The comparison used the previously saved, authenticated copies.
- Packaging code, installs, app builds, signing, GUI checks, and installed-app checks were not run.

An initial attempt stopped before any HTTP acquisition or archive-reader process because the strict preflight found that `/usr/bin/tar` resolves to `/usr/bin/bsdtar` on this Mac. Its failed receipts and code remain preserved. The corrected attempt uses the exact canonical reader path, rejects special mode bits, and retains all original bounds.

The data reader was the canonical root-owned `/usr/bin/bsdtar`, with its identity checked around every child. Each member was read from a separately opened archive descriptor into bounded stdout, using a fresh empty private working directory. All twenty reads returned the expected byte counts and hashes with empty stderr. No filesystem extraction occurred.

The [electron-builder metadata](https://registry.npmjs.org/electron-builder/26.15.3) and [app-builder-lib metadata](https://registry.npmjs.org/app-builder-lib/26.15.3) supplied the archive URLs and SRI expectations. The [libarchive stdout implementation](https://github.com/libarchive/libarchive/blob/master/tar/read.c) informed the reader design; correspondence between that upstream source and the installed OS binary is not claimed.

The archives remain private pinned data files; this report and its metadata do not duplicate them. NPM attestation signatures were not cryptographically verified. This comparison does not establish signed provenance, a complete archive inventory, member type or uniqueness, the full installed tool payload, or runtime import closure. Byte counts are returned data counts, not measured native compressed reads; the elapsed observation is not a benchmark.

The next package prerequisites remain: review the Mac app-creation and dependency-collection paths; bind the full private builder and Electron inputs; enforce the final manifest, configuration, and selectors; complete guarded copying, ownership, lifecycle, and full package inspection; then perform the actual build and app verification. The recorded 735.324 ms pause remains unresolved. The complete 37-group, 131-clause goal with exactly three exclusions and approved extras remains incomplete.

No product code or tests changed. The existing 60 global / 47 private helper checks remain historical passing evidence and were not replayed. No push, worktree, root documentation, handoff, agent instructions, profile, account, app, or installed-app changes were made.
