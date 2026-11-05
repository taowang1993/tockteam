# Runtime Row Copy Candidates

A new pure converter pairs one runtime inventory row with its seven-field filesystem witness. It validates the entry index, type, owner, permissions, size, historical SHA metadata and literal runtime-root selection, then returns a detached, deeply frozen candidate array. Literal symlinks remain unresolved. No source file is opened or hashed by the converter.

The same six-case test file first failed all six cases against the 152-byte null implementation, then passed all six against the 6,015-byte implementation. Both raw returns and complete stdout/stderr are preserved. The test file's SHA256 stayed `c3defc6a544bb755fe08bbc815adc2069bca3f9748e66b929994ea065e38ac8b`. The earlier module pin in the RED records is historical; its exact source body is retained separately. The four prior ancestor-guard cases and legacy counts of 60 global and 47 private helper cases remain separate and unchanged.

The tests cover matching file metadata, both runtime roots and the structural stage directory, literal alias witnesses, identity and permission mismatches, malformed root tags and hashes, Unicode byte boundaries, getters and proxies without callbacks, ordinary data arrays, input immutability and frozen output. Large file sizes, including 121,911,744 bytes, are accepted as metadata. The 65,536-byte retained-metadata limit is not a whole-source-file limit.

Before the first RED run, review clarified accessor/proxy rejection and malformed text handling, corrected an unexecuted test draft's mistaken whole-file limit, and added permission/prototype boundary assertions. Earlier drafts remain preserved privately; no completed test was weakened. Final implementation and test protocols passed the three review perspectives. Publication does not rerun them.

The included accepted-input reference binds saved logical and filesystem metadata for 232,813 runtime files totaling 2,626,608,809 bytes. Only bounded schema samples have been inspected for the new copy plan. The complete streams have not yet been joined, aliases have not been checked for closure, and current runtime payload bodies remain unhashed. An owned destination, actual copying and independent destination verification are still required.

This is a tested metadata component and planning reference. Copy eligibility, tool/package execution, package ownership, installed-app acceptance and the full 37-group goal remain open. The 735.324 ms pause is unchanged.
