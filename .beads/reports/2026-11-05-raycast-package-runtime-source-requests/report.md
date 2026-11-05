# Runtime Alias Source Request Plan

## Completed Preparation

The bounded own-metadata request plan is prepared and independently accepted. It joins 18,831 source aliases and 4,856 distinct terminal requests to authenticated candidate metadata. Its 59,570 records comprise 40,739 directory rows and 18,831 alias rows. The plan contains 896 files (28,037,939 bytes) and 27,492,588 wire bytes; the wire SHA-256 is `0f3bcf8d2d55ca32c4786b23bb899804656eb6de1a03cccce0f3cc32b794cc49`. Directory rows account for 10,467,246 bytes and request rows for 17,025,342 bytes.

The driver read the accepted alias-plan packets once (507 files) and candidate packets once (3,740 files): 4,247 packets and 133,625,650 bytes total. It retained no all-file map. Retained directory-row serialization and alias-row serialization each stayed within 32 MiB; these are serialization limits, not heap bounds. The work model accounts for 330,045 driver and 78,401 caller normalizer calls (408,446 total). Their acceptance limits do not promise runtime, heap use, or syscall counts.

A private helper was prepared against six filesystem-fixture cases: all six produced assertion failures in the RED run and all six passed in GREEN, with no skips, cancellations, or stderr. The driver and caller both exited successfully. Root and independent strong reviewers passed all three requested reviews before and after execution. Four native streams were independently decoded and hashed. These checks did not exercise original-runtime aliases.

## Next Physical Checks

The plan schedules future checks only: 795,714 ancestor lstat attempts, 75,324 leaf lstat attempts, 18,831 readlinks, and 37,662 repository realpath checks, with at most 24 guard directories. No original-source physical check ran. Literal link targets were compared only as data; they were never used to form query paths. C0 and DEL were excluded from paths and link literals. Source-candidate association is attested by the pinned driver. The caller independently checks new output, ancestor unions, and costs without replaying source inputs. Alias semantics were not independently recomputed. Physical chains, provenance, and an atomic snapshot remain unverified.

## Scope and Publication

This is metadata-only preparation. Runtime payload body hashes and copies are zero; no replacement app was built, and packaging, copy eligibility, physical closure, package-owner approval, and full-goal completion remain false. The full 37-group, 131-clause goal remains incomplete; its scope retains exactly three exclusions and the approved extras. The 735.324 ms pause and installed, native, visual, provider, and human acceptance checks remain open.

The publication protocol selects 62 input artifacts and adds a catalog and checks for 64 versioned files. Export adds ten files for 74 total; actual publication, commit, and export status is recorded by their receipts. Preparation used byte-identical flat copies of cached accepted canonical JSON for inputs, summary, and result; original paths were not reread for that copy step. The mapping records both original and copy pins. Preparation history, including failures, is preserved separately. The immutable result omits the `originalRuntimePayloadBodyQueries` field; summary, returned, caller, and parent controls declare zero. Do not infer that the result itself contains that field.
