# Native Load and Signing Checkpoint

## Package and Load Evidence

- The actual package builder exited successfully; signing process group 42342 retired, codesign --verify --deep --strict exited 0, and HOME was preserved.
- Native addon 154cf98d (universal, ABI 6) loaded in two fresh, owned, inactive Electron starts. Both starts had clean quits; controllers were unused and closed. Each fresh profile reported no installed or enabled extension and zero extension children. The command-fixture directory was absent and no screenshot was taken. No menu, update, or global input was triggered.
- Native addon bytes (1,226,224) and ASAR SHA-256 (b88bea9c5e4d0b9d9802ef2b782ac4a43c094631c927359b17a364d065932ffc) remained unchanged. The signed bundle fingerprint (fec1b9f5) was sealed and unmodified. All five integrity flags, checks, and cleanup passed; errors, failed requests, changed protected files, remaining processes, and unowned processes were empty. No SecurityAgent appeared.
- Consumer result records 77 observations and the supervisor records 53; these are separate counts and are not added together. The supervisor reports successful stop and a retired worker process.
- Post-sign custody check confirmed all 602 accepted private Electron inventory entries: 274 files, 314 directories, 14 symlink literals, 301,152,514 file bytes. Every file SHA and mode matched the accepted source inventory; all file link counts were 1.

## Checks and Review

- Native-only policy test moved from the recorded RED to GREEN; the focused suite passed 46 checks. Root typecheck exited 0 with empty stdout/stderr. Both actual CLI refusal checks passed before any package-proof read. Root and independent review (b875595d) are included.
- The independent review finished after the actual run started; this chronology is preserved. Source commit: 9374fc79.
- Sessions 61912, 35042, and 41015 and worker 43251 are recorded terminal-retired; no retired session was queried again. No app or verification job is active.
- last-exec-observation is historical: it recorded a running state at that earlier tool return and does not establish current activity.
- Raw RED stdout is preserved, including whitespace diagnostics. The archived review addresses a nonblocking coverage point.

## Scope and Remaining Work

This checkpoint does not claim whole-goal completion. The full 37-group/131-clause scope with exactly three exclusions plus approved extras remains unfinished. Native presentation/drawing, installed/provider flows, human review and the 735.324 ms restore pause remain open. The prior native64 attempt failed its 512 MiB free-memory floor; it is not retried here. No general command, storage, image, or manual six-step replay was performed.

Archive includes 28 copied receipts with byte and SHA-256 pins in manifest.json; raw stdout/stderr bytes are preserved.
