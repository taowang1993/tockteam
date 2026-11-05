# Private Runtime and App Inputs

Runtime copying is complete. The fresh private runtime contains 232,812 regular files, 40,738 directories and 18,831 literal aliases, totaling 2,626,608,809 file bytes. Every destination was independently whole-hashed; source identities and expected hashes matched, directory names and identities matched, physical destination alias targets were confined and matched, and all required sync/close checks passed. The actual worker exited 0. This closes only tockteam-qwzg.10.5.12.14.

The private application now contains the exact prepared 1,848-byte manifest and 225 accepted CPU output entries: 207 files, 18 directories and 66,656,576 bytes. Source contents and full metadata matched the accepted c707508c CPU artifact before copying; independent destination hashing and post-read namespace checks passed. The owner and manifest stayed unchanged. The app-copy worker exited 0. Task .15 remains in progress.

Both operations used the existing pinned copy/verifier helpers. The source and destination metadata digests differ because copied inode identities differ. Root and an independent reviewer applied all three review perspectives before each actual copy. Syntax status 0 was reported by the drafting agent; its native syntax output was not separately persisted. The real copy results and actual tool returns are included.

Input HEAD: e41b8d176a95b7b7547ce7a5ee65ca0495ec3f37. Product source remains 0745183c1715c27001ffdd3be860ca96c6557bb6, CPU build c707508c362b24f7d9b616bd2560f38ac1a234da.

## Preserved Attempt

The first runtime attempt was intentionally stopped after excessive redundant guard overhead became observable. The last observed completed count was 80,000 files and 732,369,727 bytes; the exact termination count is unknown. Its native exit was 143. The partial HF5SRu tree is preserved and unadmitted. The tool truncated the terminal shell's heredoc echo; the returned text and truncation marker are preserved. The successful fresh v2 operation did not adopt or modify that tree.

## Findings

Confirmed tooling findings: 5, all corrected. Confirmed product findings: 0.

1. **P2 — Redundant Copy Guards.** Repeated destination path resolution and fixed runtime checks made the first copy too slow for its acceptance window. runtime-copy-03.mjs keeps every ancestor identity/type/owner/mode check, checks destination ancestors from root to leaf, and performs runtime invariant checks at metadata, phase and periodic boundaries. The fresh full copy completed successfully.
2. **P2 — Missing App Helper Import.** The initial app-copy draft referenced mkdirSync without importing it, preventing directory creation. The import was corrected before execution; app-dist-copy-02.mjs completed the real copy.
3. **P2 — Missing Pin Names.** Initial app scope records omitted names required by module selection and owned-pin authentication. Names were added in scope 02 before execution; all helper and starter bindings passed.
4. **P2 — Incompatible App Count Assertion.** An initial counts-only object was compared against a larger expected object, guaranteeing refusal. The redundant assertion was removed; exact expected artifact equality and verifier counts remain.
5. **P2 — Mixed Source and Preparation Heads.** The initial app draft conflated the historical CPU source head and the current preparation head. Scope 02 names acceptedCpuHead separately; current preparation and historical output bindings both passed.

## Remaining Work

Stage the remaining launcher/type/license/icon files, production dependencies and build-tool payloads; finish the Electron/control inputs; build and inspect the actual private package. Three extra files still need source-commit content checks: bin/tockteam.cmd, assets/TockTeam-Desktop.icns and assets/icons/512x512.png.

The replacement application has not been built or installed. The installed app is unchanged. Full 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain unfinished; the saved 735.324 ms pause and other native/provider/human acceptance remain open. These are ordinary drift guards, not an atomic snapshot or upstream payload-provenance attestation.
