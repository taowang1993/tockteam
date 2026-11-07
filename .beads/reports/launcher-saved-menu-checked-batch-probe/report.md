# Bounded Saved Menu Read and Digest Probe

The private four-lane reader met the comparison gate. Across six rotated runs, the median for reading and hashing eight warmed bundles fell from **57.00 ms to 20.88 ms**. All pairs were faster and the slowest four-lane batch was **21.58 ms**. The preselected gate was a median ratio at or below 0.60 and a maximum four-lane batch of 50 ms. The observed ratio was 0.366.

| Reader | Median for Eight Bundles |
| --- | ---: |
| Streamed product reader | 57.00 ms |
| Private reader, one lane | 55.69 ms |
| Private reader, four lanes | 20.88 ms |

The comparison ran in staged arm64 Node 24.20.0 on eight distinct synthetic bundles, with 1,016 files and 126 MiB of approved bodies. It timed directory enumeration, ordering, checked reads, hash framing, metadata copies, checked selection and directory verification. Each output contained the same digest, manifest, icon and selection bytes as the streamed product reader at `2bbeee22c4bea423dd8dc365bbdb3fe4f815d4e4`. The test kept file and bundle contents immutable during measurement and warmed all three paths.

## Boundaries

The native probe copied plans into its own storage before starting workers. It used the caller and at most three joined native threads. Each lane had one 256 KiB read buffer and at most one open payload file at a time. The native part checked each descriptor before and after reading and rechecked the path. The JavaScript part checked selection and directory identity after the join. Owner-execute changes, symlink substitution, new directory entries, a ninth job and a fifth lane were all refused. The existing resource floors passed throughout. The compiler group retired, and the owned fixture and compiled probe were verified and removed.

The first compile failed because the SDK treats `size_t` and `uint64_t` as distinct template argument types. The corrected probe converts the already bounded size before selecting the read length. The initial failure receipt was kept and its empty fixture directory was verified and removed.

This is a direct reader comparison. The controller, catalog trust, saved launch state, Electron, native button publication and teardown are outside its timing. The 64-menu signed Electron baseline remains the latest full restore measurement. [Signed Electron Baseline](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-saved-menu-electron-roster-3e3d36ed/report.md)

## Product Integration

Use the accelerator for groups of independent installations during final restore. Preserve the streamed single-bundle reader for discovery and when the optional first-party bridge capability is unavailable. Keep the sorted path, length and mode framing in shared TypeScript code. Copy only validated file plans to native workers, and return digest and the metadata from the same checked reads. Preserve per-installation rejection order, current catalog namespace and trust, the latest saved state, and the live-menu dedupe. Keep the final join, verification and publication in one turn.

Before changing the controller, add a public regression that demonstrates batch use for two or more cold installations and withholding publication if final verification fails. Review the production bridge and run the same representative signed Electron proof with real native teardown after integration.
