# Tool Payload Manifest Path Preparation

The manifest path mismatch exposed by the first actual payload observation is fixed in a new pure verifier. A production-shaped synthetic test reproduces the error before the fix and passes afterward with the same test and fixture bytes. The new reader, caller and cold-loader contract are accepted as source preparation only. No second actual payload observation has run.

| Check | Result |
| --- | --- |
| Positive regression | One genuine red-to-green cycle with unchanged test and fixture |
| Boundary checks | 27 groups pass, including five new manifest-path mutations in one group |
| Sealed array integration | One synthetic case passes with the new verifier and fixture |
| Current distinct private cases | 29 |
| New reader and caller syntax | Two checks pass; entry modules remain unexecuted |
| Root and independent source review | No remaining material source findings |
| Actual payload acceptance | Pending a new exact launch review and successful observation |

The original verifier selected the captured manifest label using `root + '/package.json'`, then compared the plan's absolute manifest path with that relative label. Verifier 02 keeps the label check and binds the original manifest path to `sourcePackageRoot + '/package.json'`. Manifest identity, size and SHA checks remain. The repair adds no path normalization or filesystem access.

Fixture 02 now carries an absolute source base, package root and manifest path while keeping captured inventory labels relative. Its records, identities, digests, counts and original assertions are preserved. The positive test explicitly asserts both path relationships and their difference. The new boundary group rejects a relative manifest path, a sibling root, a wrong filename, a changed source root and an absolute captured label. The pure verifier still requires an authenticated first-party plan and bounded native JSON; it does not establish the origin of arbitrary non-manifest digests.

The saved positive regression failed once on a separate buggy copy of the verifier, with the expected absolute-versus-relative mismatch. Only the new helper copy changed before the same test passed. The prior spent verifier is untouched, and the buggy generation-02 copy is preserved as a backup. This is one genuine TDD cycle, bringing the recorded cumulative count to 42. The first failed production observation is preserved separately and is not counted as a TDD red test.

The sealed-array test uses synthetic I/O for one control, two summaries and six records. It verifies native-JSON normalization, three opens and closes, six data reads and six EOF checks. The synthetic path and descriptor never reach the operating system. Its only filesystem reads are the known pinned parser code. The 29 private cases comprise the positive test, 27 boundary groups and this integration case; syntax checks are reported separately.

Reader 02 and caller 02 bind the fixed verifier, the new cold-loader contract and distinct generation-02 output names. The caller also binds the new reader. Both entries explicitly compare the contract's row-verifier pin with their own pin. Root verified the exact transformations against the preserved failed generation. Four members of the 18-source graph change; the other 14 remain frozen. Forty literal source references and the contract delta are checked.

The second source-delta record preserves the first and removes three unrelated historical read-scope/runtime notes from its inherited import-order description. Source pins and all forty references are unchanged. The current record explicitly identifies known source and contract reads as data; it grants no cold-process or launch acceptance.

The capture contract remains a 245-root, 7,529-record observation with one control and 245 root summaries. The dataset cap is 4 MiB, with 64 KiB stream chunks and complete native rows. Two payload-hash passes per actor retain the exact combined 275,909,384-byte budget and four-million combined logical-port cap. Post-persistence identity checks and independent comparison of every record and summary remain required. These limits do not establish a total heap bound, atomic snapshot or kernel sandbox.

The [failed terminal binding](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-tool-payload-failed-attempt-e1b0218e/launcher-package-tool-payload-failed-terminal-binding-01.json) and its six logs remain immutable at parent checkpoint `e1b0218`. The failed packet, actors and tool session are retired and must not be replayed or queried. Publication of this preparation does not rerun completed tests or producers. Archived runner source is evidence and grants no replay authority.

Next is a new preflight and exact inner/outer/tool packet bound to the current clean source checkpoint. Fresh Root and strong review must cover the shell, cold import history, arguments, watchdog, output absences and terminal capture before one new bounded observation. Actual payload acceptance, source provenance, projection, dependency resolution, production closure, package ownership, packaging, native/GUI/installed checks and the full 37-group / 131-clause goal remain pending.
