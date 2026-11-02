# Package Copy Bridge Checkpoint

The copy bridge delegates source paths, names, modes, links, byte counts and hashes to the accepted inventory verifier. It invokes directory and link copy callbacks only after the corresponding source row passes. Its file-copy callback supplies the source hash measurement during copying, avoiding a second source payload read. Failures stay latched, and successful results remain explicitly provisional.

Two genuine test-first cycles cover unexpected-name rejection before reading or copying that file, then mixed directory/file/link copying. The focused three-file run passed all 23 checks, including 17 boundary checks and four private compressed-inventory cases. An unfinished JSON root or a source-file close failure prevents copy finalization after provisional rows; a wrong compressed-source hash prevents creation of the copy consumer. The tiny archive fixtures were removed after the checks.

Independent review applied the code simplification, security and performance references and found zero material issues. Root verified the saved review, source and test bindings. The included failed setup receipt records an incorrect parser-helper import; it failed before archive fixtures opened, and only that import reference changed before the passing run. It is separate from the genuine behavioral RED tests.

These bridge tests use trusted simulated copy callbacks. The actual filesystem adapter for known directories, links and owner guards is still needed, followed by complete destination content hashing and exact name/mode/link/metadata verification. This checkpoint does not accept a copied package tree.

Task `tockteam-qwzg.10.5.12.11` and the full compatibility goal remain open. No full-stage copy, package owner, GO, dependency acquisition, builder, signing, app, native or installed check was performed. The scope remains 37 groups, 131 clauses, exactly three exclusions and the approved extra controls.
