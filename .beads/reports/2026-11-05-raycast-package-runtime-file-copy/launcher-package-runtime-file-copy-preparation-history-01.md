# Runtime Copy Preparation History

A Luna agent returned a test draft as text only and performed no filesystem operations. Root corrected it before saving: source files receive their declared mode with fchmod and fsync; destination modes include file-type bits; an existing destination is created before its parent pin is captured; collision checks require EEXIST, descriptor closure, and unchanged source and destination state. An unused constant and an assertion mirroring an absent implementation field were removed. Root added direct link-count observations and option non-freezing checks.

Root saved test 02 and runner 01 without running tests. Strong pre-RED review found two gaps: read-only source coverage was missing, and the native spawn buffer differed from the declared capture cap. New test 03 uses a 0440 shared source and asserts exactly one read-only, no-follow, nonblocking source open. New runner 02 uses a 262,144-byte spawn and retention cap with at most 17 chunks per stream. Normal checkedFile and saveNew limits remain 65,536 bytes. Old drafts remain unexecuted and preserved.

The first RED run, b319f8, was accepted: the child exited 1, all eight tests failed with ERR_ASSERTION, and no import, syntax, reference, or type error explained the failures. Root independently joined the receipt, raw return, and two streams before replacing its known 53-byte null stub with the implementation. The replacement checked the old full identity and content before writing, syncing, closing, and reading back; it does not claim atomic replacement. The null source is preserved separately.

The first GREEN run, 7ef175, passed the same eight tests. Test 03 and runner 02 were unchanged. The 10,863-byte implementation was unchanged after GREEN. Existing completed helper tests and original-runtime observations were not replayed.

Root post 01 used an inaccurate field saying fixture destinations were independently hashed. Tests actually compare successful destination bytes directly. Root caught this before adoption and created post 02, which removes that field, states the direct byte comparison, and retains the requirement for a whole-destination hash during real runtime copying. Post 01 is preserved; neither tests nor implementation changed for this correction.

Root and independent strong post-review authenticated the small controls and independently decoded and hashed all four native streams. RED stdout was 8,532 bytes; GREEN stdout was 1,454 bytes; both stderr streams were empty. Source and fixture bodies were not rescanned for post-review.

The helper is a distinct runtime-specific component. The original copier and reader core retain their earlier contracts. No real runtime-copy or package execution permission is inferred from private-fixture success. No app, installed copy, account, profile, GUI, or native interaction changed.
