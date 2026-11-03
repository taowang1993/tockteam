# Lockfile Parser Payload Candidate

The read-only `js-yaml@4.3.1` package-tree capture completed successfully. It recorded **45 entries: 37 files, 8 directories and no symlinks**, covering **961,561 source bytes**. The 16,088-byte saved candidate contains the tree inventory, original file identities and content hashes; it does not archive the JavaScript bodies.

The candidate SHA-256 is `bc016acf7b611cf4f6c0c4f0384dcf8ca1b1a81415cd3d066ed5152bf0ef44a4`. Its normalized inventory digest is `25629290e8a5532b7d21a464701aed31f33afed5afebffeb650b8aff28d6406e`.

A fresh preflight bound the reviewed worker/caller, Node runtime, source selection, helpers, current HEAD, limits and six output names. The worker and caller both exited 0. The worker hashed every file twice; the caller independently verified the recorded namespace, content hashes and original identities twice, then checked all captured identities again after writing its admission. Combined hashing read **3,846,244 bytes**, below the 8 MiB bound. The original recorded package root, base directory, manifest and two previously inspected code files remained unchanged.

The capture allowed at most 512 entries, 256 KiB of encoded records, 1 MiB per file, 320 KiB per dataset and 90 seconds for the worker. These are file-read and encoded-data bounds, not a total-heap bound. Accepted capture, verifier, Node filesystem and sealed-JSON helpers were reused without modification.

Exact staged-Node `--input-type=module` stdin commands, environments, source identities, preflight, terminal observations and raw output are preserved. Raw stdout/stderr were saved before status checks; the caller's exact zero-byte stderr is included. Both process IDs are retired. No completed producer was replayed.

A separate static inventory covers **25 captured CommonJS module files, 111,448 source bytes and 65 literal require calls**. Root independently matched every selected file and recomputed the lexical counts. This is source-data inventory; it does not establish runtime resolution, code safety or execution approval. Complete entrypoint/effect review remains pending.

Root and independent reviews applied simplification, security/hardening and performance references. **Confirmed findings: 0.** The final data-only review verified the preflight bindings, candidate hash, counts, successful terminals and independent checks.

**No js-yaml module was loaded or evaluated.** Library/package execution and package-owner GO remain false. The recorded hashes establish this local filesystem candidate; they do not establish registry provenance or a complete tool dependency closure.

This work supports investigation of an authenticated production-dependency copy route. The existing pnpm legacy-deploy frozen-input issue remains open. Next, the captured CommonJS entrypoint and effects need review, and a bounded pinned loader needs meaningful fixture tests and a separate narrow Root/strong data-parser execution scope before parsing the locked metadata.

Packaging preparation `tockteam-qwzg.10.5.12.11` and the full 37-group/131-clause objective remain incomplete. Exactly three exclusions and approved extra controls remain in force. No dependency acquisition, builder invocation, signing, app/native/installed action, source build or stage refresh occurred.
