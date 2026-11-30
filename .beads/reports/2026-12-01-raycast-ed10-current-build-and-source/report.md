# Current Mac Build and Source Verification

At ed10e7fb, both production builds matched across all 208 outputs. The direct, non-incremental TypeScript check passed. The private copy checked 19,217 Git-tracked files. Its initial ownership check found inherited reports that differed from the current tree. The corrected copy replaced 219 of those report files with their exact Git blobs before either build.

The signed Mac candidate contains 149 byte-identical build files. The remaining notice inventory differs only in its build-source path. Four resources outside the archive and both root notices also matched.

The private suite ran 1,084 files out of 1,087. It recorded 7,626 passes, 49 skips and two checkout-dependent failures. Those exact cases passed separately against 120 checked inputs. The reconciled result is 7,628 passes and 49 skips, with three held files. Both new Form focus cases passed in the private suite.

The builds, suite and checkout rechecks retired all 4,293 observed processes across their recorded runs. The original suite and preparation exits are preserved. Separate cleanup removed their empty wrapper directories and 219 entries at the top of the owned test fixture directory. The checked source copy and signed candidate are retained for the next release checks.

The release still needs its remaining opted-in cases, current installed matrix, live keyboard and macOS integration checks, and release signing. [Evidence](proof.json)
