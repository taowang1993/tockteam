# Current Launcher Source and Signed Package Verification

Source dd113547 recorded 7,671 passes, 11 skips and three held files. The private archive recorded two checkout-dependent failures. Both passed in the canonical checkout after 120 inputs matched dd113547. All 38 approved opt-in cases passed and their private test roots were removed.

Both builds matched across all 208 outputs and TypeScript passed. The privately signed package contains 149 byte-identical build files plus one notice inventory that differs only in the source path. All 51 notice and provenance paths passed readback. Two preliminary checks refused stale or mistyped input digests before execution. Both were corrected and their temporary files were removed.

All 15 installed scenarios are prepared against the current package. The preparation reused the sealed verification package and left the iPad copy closed. The installed matrix, the remaining live Mac and iPad checks, and normal signing still need verification. [Evidence](proof.json)
