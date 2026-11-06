# Native Mask Boundary Pixels

The exact-source AppKit fixture now checks pixel0,0 outside both masks. Actual circle and rounded-rectangle samples are [0,0,0,0] premultiplied RGBA. The rounded interior at3,3 remains [255,255,255,255], so an unmasked square fails the new check.

The opt-in run passed all15vectors/45draws, now sampling seven points per frame. Production source33822B/SHA04b6e9ef3047360d81799848231ec3e7c52f84ffed5b01abc5c5062647c41413 is unchanged. This adds missing evidence for existing behavior; no artificial failing phase or product defect is claimed.

Universal arm64/x86_64 compiler and reader groups40398/40409 retired; private rootF1pFAv was removed after identity checks. TypeScript exited0; default mode exited0 with one skip and no native execution. Root applied all three review references and found0 remaining correctness/security/simplification/performance issues in the small test-only delta.

This remains offscreen source-component evidence. The signed app still predates native color fix883a4c99; rebuilt addon/package, actual menu and human acceptance are separate. Full image clauses and37/131/exact3-plus-extras remain unfinished.
