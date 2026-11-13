# Bundle Fingerprint Cache

Private Mac package verification repeatedly scanned and read the 3.1 GB, 233,158-file bundle. The first launcher refresh reached its 300-second deadline and retired cleanly. The shared proof helper now reuses a file hash only when its full identity still matches, while walking and validating every directory, file, and symlink on each pass.

The schema-1 seal and direct-file result stay compatible. Cached values contain metadata and hashes only. The directory walk checks ancestor identity before and after traversal, bounds entries/bytes, and refuses escaping links or drift. A snapshot export supplies full modes, ownership, inode/link counts, file hashes, and link text from that same walk so copy comparisons can avoid separate per-file reads.

Validation: two genuine missing-behavior failures against the original helper, then 9 bundle checks and 14 selected installation checks passed with no skips. Full nonincremental types passed with empty output, and all observed test groups retired. Integration also caught a missing identity-refusal diagnostic; the message was restored without changing its predicate. Raw initial and final outcomes are preserved.

The reviewed prototype completed a fresh private clone, launcher-member update, ad-hoc signing, and strict signature verification. Its stages recorded base sealing at 37 seconds, copy verification at 122 seconds, signature verification at 210 seconds, and final base sealing at 234 seconds. These are one-run stage observations, with filesystem caching uncontrolled; they are not a cold/warm benchmark or a cross-machine claim. All seven tool groups and the outer group retired; no SecurityAgent appeared. The shared helper differs from that prototype only by the added identity-refusal context string.

The package refresh remains uninstalled and unlaunched. Its inherited Main/native revisions and refreshed frontend revision remain separate; signed-app form/preferences checks belong to the next gate. The earlier failed partial output and original timeout receipt remain retained and unused.

`verification.json` binds the source and selected checks. `prototype-package-proof-pin.json` binds the separate private artifact without relabeling it as runtime or full-goal acceptance.
