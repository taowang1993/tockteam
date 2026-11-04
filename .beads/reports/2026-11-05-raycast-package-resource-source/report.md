# Remaining Resource Source Verification

The three remaining resource files passed current identity and whole-file hash checks at source head `85e390a7ce371ee2705f163b6d4c9adc4f8be0e9`. Their recorded identities and expected SHA-256 values matched.

| Resource | Bytes | SHA-256 |
| --- | ---: | --- |
| `assets/icons/512x512.png` | 23,740 | `6d71ab68d14fa45a73cf454bb23fc42dd7779101a56edf9ce7e18d7b44d0bd69` |
| `assets/TockTeam-Desktop.icns` | 239,630 | `4bae70a0a002ffcd7dac0a7446304309b26c41075027fb607643467c95db19ad` |
| `bin/tockteam.cmd` | 563 | `c6422edba878b8fe0bea4d55d92ea65b62549a0da7246c67004434ebab4fc961` |

The expected records were first extracted from the authenticated 1,454,762-byte OWN build-input snapshot. The streaming reader verified both same-descriptor SHA passes, all 3,117 rows and their digest, two EOF probes and successful close. It returned 2,909,524 bytes across 48 reads. Exactly one record matched each full resource path. The lookup produced five private metadata files totalling 10,093 bytes; it made no current-resource queries.

The separate current observation checked the recorded repository and `bin` directory identities before accessing assets. The previously unrecorded `assets` and `assets/icons` directories were captured for this run, required to be canonical and owned without group/other write access, then frozen and rechecked. They are run-only guards, not adopted historical baselines. Every resource had to match its recorded identity, size and canonical path and have one link.

Three zero-byte descriptor probes completed before any resource contents were read. Each subsequent hash call covered the exact whole-file range and used the historical SHA as its expected span digest. The unchanged reader streamed 263,933 bytes in six reads, returned null body content and issued six closed, identity-matched receipts across the metadata and body phases. The generic reader's source-pin digest flag remains false; the caller separately verified each full-range expected hash match.

All four parent identities and all three resource identities matched before and after the content reads. The files were hashed as opaque bytes: no image decoding, command execution or directory enumeration occurred. No resource bodies were saved or exported.

The current observation produced six OWN metadata files totalling 17,052 bytes in:

`/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-resource-source-g7MNAx`

Its caller independently checked the new metadata bodies, pins, exact names, before/after guards and the six span receipts. That check verifies the saved evidence and is not an independent physical rescan or an atomic snapshot. The historical lookup's five-file private directory remains pinned; its result was copied byte-for-byte to a uniquely named OWN control for publication, and the current selection file preserves all three historical rows.

Prelaunch review tightened child-reported paths before reads and clarified that descriptor close is attempted on failure, with bounded aggregate error details retained. Earlier drafts remain unexecuted. Root and strong reviews covered code simplification, security and hardening, and performance optimization; no material finding remained. No test suite or product code changed; genuine test counts stay at 60 global and 47 private. Normal 65,536-byte retained-file and 8 MiB per-call reader caps remain unchanged; the largest read request here was 239,630 bytes with a 65,536-byte streaming buffer.

Both successful observers are retired. Their source inputs and current resources must not be re-read for context, documentation or publication. The five resource mappings and separate Mac icon policy remain unchanged. This result covers the selected source files; provenance, physical closure, destination verification, copying, packaging and the full goal remain open.

Next work is the exact packaging toolchain and Electron 42.3.0, the unresolved tool-input requirements, copy budgets and final manifest binding, followed by a separately reviewed package operation and complete inspection. Mac/native, installed-app and the 735.324 ms pause checks remain open. The full 37 groups / 131 clauses / exactly three exclusions plus approved extras remain incomplete.

Related evidence: [First-Party Source](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-current-first-party-f3aaa40c/report.md), [Current App Source](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-current-app-source-065a574f/report.md), and [Current Runtime Metadata](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-runtime-metadata-85e390a7/report.md).
