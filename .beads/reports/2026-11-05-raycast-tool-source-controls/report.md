# Tool Source Controls and Guard Regression

These controls produced the accepted observation of 262 selected tool package trees at source HEAD `ca2cc4c653384192643b5986002d3ff94389b6d2`. The observation data is committed separately at `114cd68d8d0c11366544f58cb158850984031bab`; this group preserves the final scope, observer, caller, raw returns, review, reusable ports, cost calculation, and guard regression evidence as data.

The guard checks every registered ancestor's full seven-field identity before and after guarded operations. It performs one canonical-path check on the deepest ancestor in each chain. It does not cache identities or skip ancestor checks. The 599-byte guard is included exactly in the final observer. The retained 505-byte earlier implementation is the genuine RED source.

The same four-case test file failed one case against the earlier guard and passed all four against the corrected guard. The failing assertion measured eight guard calls where five were required. Other cases cover the repository boundary, an ancestor changed before the next uncached check, and a symlink ancestor. Both runs used new private fixtures and queried no original package paths. The four new cases are reported separately from the unchanged legacy counts of 60 global and 47 private helper cases; none was rerun for publication.

The corrected per-path cost model accounts for 234 package bases with parent depth four and 28 scoped bases with parent depth five. It predicts 6,574,814 counted core methods for the earlier guard and 3,927,040 for the corrected guard. The accepted source observation used exactly 3,927,040 methods and 14,301 file reads under the unchanged 4,000,000-method limit. These are protocol counters, not kernel-call counts or a benchmark. The earlier uniform-depth and raw-stat cost estimates were withdrawn before the successful observation.

The first source attempt exhausted the same method limit after 3,960 matching hashes and 8,057 reads. Its saved partial evidence contains 949 directory and 3,859 file-body witnesses; 101 additional body witnesses remained unsaved. It has no accepted final result. Its owned-output index is retained here without reopening the original package sources or replaying that attempt.

Publication copies and verifies owned evidence only. It does not rerun observers, calculators or tests. Archive provenance, runtime import closure, private input copying, tool and package execution, package ownership, installed-app acceptance, the 735.324 ms pause and the full 37-group goal remain open.
