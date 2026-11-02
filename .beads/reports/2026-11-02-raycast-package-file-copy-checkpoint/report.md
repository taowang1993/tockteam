# Private Package File Copy Checkpoint

A new one-file helper copies an authenticated source to a new private destination with bounded 64 KiB reads, exact source SHA-256 and byte checks, exclusive creation, short-write handling, explicit permission preservation, fsync and descriptor-close checks. It guards source and destination identities and the supplied known parent. Failed partial output is preserved with an unaccepted receipt.

The result is explicitly provisional: its output digest is an expectation, not a measured destination digest. The caller must finish authenticating the source inventory and archive, then verify the complete destination names, links, modes, metadata and file hashes before packaging can read it. Owner-marker and higher-ancestor guards remain the caller's responsibility.

The first test genuinely failed against the unimplemented helper and passed unchanged after implementation. The focused run passed all 24 checks with no skips or cancellations. That includes 22 injected boundary cases and a real macOS private-file copy followed by destination hash and identity checks. Its fresh test fixture was removed after success. Independent review applied all three review references and found zero material issues; Root verified the saved file and test bindings.

This commits the file-copy foundation for Task `tockteam-qwzg.10.5.12.11`. Full inventory-to-private-tree composition, the guarded package protocol and actual Mac acceptance remain open. No package owner, GO, dependency acquisition, builder, signing, app or native check was performed. The existing four-file refresh helper and the built product stage were unchanged.

The full compatibility goal remains incomplete: 37 groups, 131 clauses, exactly three exclusions and the approved extra controls.
