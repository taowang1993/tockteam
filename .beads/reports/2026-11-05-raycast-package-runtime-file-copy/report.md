# Runtime File Copy Helper

The new runtime copy helper passes eight private filesystem tests. The same test and runner first produced eight assertion failures against a null stub, then eight passes against the implementation, with no skips, cancellations, setup errors, or stderr. Root and an independent strong reviewer passed code simplification, security and hardening, and performance optimization reviews before and after execution.

The helper accepts read-only regular sources with a stable positive link count. It captures the first link count after matching the expected seven-field identity, then compares later path and file-descriptor observations. This observed count is not a historical link-count attestation. Sources are opened read-only with no-follow and nonblocking flags. The private shared-file test uses mode 0440, checks those flags, and confirms source and peer identities remain unchanged.

Copying uses one 65,536-byte buffer, handles positive short reads and writes, and checks the exact byte count, EOF, and expected whole-source SHA-256. Destinations are created exclusively, preserve the source mode, have one link, and remain provisional. Errors preserve partial output and close opened descriptors. The caller must independently hash the whole destination before admitting a real runtime copy. The existing 9,360-byte copier and 7,788-byte reader core were not modified.

The tests cover shared sources, empty files, wrong digests, existing destinations, source-link changes during reading, short I/O, option mutation by trusted callbacks, and invalid options rejected before callbacks or I/O. Successful fixture destination bytes are compared directly with expected bytes. Root and the independent reviewer separately decoded and hashed all four saved native streams; tests were not rerun for post-review.

This is a component proof using private fixtures. No real runtime payload body was hashed or copied, and the replacement app is unbuilt. File selection, verified runtime copying, packaging, app acceptance, and the 735.324 ms pause remain open. The full 37-group, 131-clause scope with exactly three exclusions and approved extras remains incomplete.

Publication is prepared for 35 Git files and 45 export files; preparation alone does not claim publication success. Rejected unexecuted drafts and the corrected root-post wording are retained with their history.
