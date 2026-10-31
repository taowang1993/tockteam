# Checked-Reader Allocation Experiment

Decision: **leave the production reader unchanged**. The narrow comparison does not establish a material improvement to the saved-menu restoration pause, which remains **735.324 ms** under `tockteam-qwzg.8.13.8.1.9`.

The preserved full-flow trace already identifies hashing and defensive file access as substantial costs. The proposed explanations were ranked as hashing work, repeated ownership checks, and buffer clearing before a complete read. This experiment tests only the last explanation. It does not replay the completed large profile, implement a native pipeline, relax authentication, or yield inside final validation/publication.

## Finite Comparison

Staged Node 24.20.0 imported the same public `readTrustedRaycastFileSnapshot()` twice. A scoped in-memory load hook changed only `Buffer.alloc(Number(stat.size))` to `Buffer.allocUnsafe(Number(stat.size))` in one variant. The product file stayed byte-identical at SHA-256 `7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5`.

Six alternating-order samples timed eight reads each of the same private 16 MiB file. Every returned buffer was then compared byte-for-byte with the fixture and its mode checked. Median time per eight reads was **8.794249 ms** with cleared allocation and **7.6750625 ms** with the in-memory alternative: a difference of **1.1191865 ms** in this particular repeated-file workload. This is not a 64-menu result, distinct-file working-set measurement, physical-disk benchmark, or proof of a pause-free host.

The experiment verified source/script immutability, the private root and file identities/modes, exact one-file inventory and final fixture bytes. It then unlinked that file and removed the empty owned root. The result records `checksPassed: true`, `cleanupPassed: true`, and no errors. Cleanup evidence covers this successful path; arbitrary-fault cleanup was not established. No extension, native addon, app, child process, saved PID probe or user data was involved.

## Review and Pins

Confirmed new product findings: **0**. Remaining experimental findings: **0**. The existing saved-menu performance P2 remains open.

Parent and independent read-only review applied all three references: simplification, security/hardening and performance. The independent reviewer verified the preserved source/script/result bytes, calculations, actual successful fixture checks and the scope of the conclusion without rerunning the experiment. The earlier full-flow proof still hashes to `ac92112d94b42dd772db82ab9b75a9d75130259be54bc9b942d9422bbc8ccbd9`.

- Script SHA-256: `fc157b9cdc6c32804724e70d983f6678ba1a189594b3151654a9d77e97b1f2cb`.
- Result SHA-256: `84de6c81f8a76621288fabcff74561311f78630b8a4f369db115b8b02b53249c`.
- Run-log SHA-256: `aad4b5d6a85e8b3c35430c047b30716c8cf1352f417f5d54b5e379f25bf3f22f`.

Exact script, result and original output are preserved in the adjacent `2026-10-31-raycast-reader-allocation/` directory. No product source, build, stage, package, GUI, installed app, account or acceptance flag changed in this experiment. Full-byte/no-follow/member/namespace/trust/state validation, private all-or-nothing publication and the no-await final pass remain mandatory. The full 37-group / 131-clause compatibility goal and approved extras remain incomplete.
