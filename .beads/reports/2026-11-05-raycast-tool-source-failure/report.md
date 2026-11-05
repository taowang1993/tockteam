# Preserved Tool Source Failure

The first selected-tool observation stopped at the unchanged 4,000,000 core-method limit. It verified all 7,769 entry identities and 949 complete directory name lists before reading file bodies, then closed 3,960 matching file hashes covering 24,458,933 bytes in 8,057 reads. It completed no final identity pass and produced no accepted result.

The failure records zero live file or directory handles, zero close errors, no unknown read-byte count and no source-close uncertainty. Its error is preserved as `ERR_ASSERTION`: the source core-call budget includes the owned-close reserve. The caller returned status 1 with no signal. Failure elapsed time is diagnostic data, not a benchmark.

This group preserves 40 owned partial files totaling 1,147,066 bytes, together with the scope, observer, caller, syntax receipts, original raw returns and later owned-output index. The saved witness shards contain 949 directory and 3,859 file-body rows. The success counter reached 3,960, leaving 101 body witness rows pending and unsaved. Per-root summaries were not flushed. The saved subset is not a complete observation.

The original attempt did not emit publication pins for every partial file. A later inventory captured their owned-file identities solely to preserve the failed output; it did not adopt any new original-source identity. The index records this distinction. The publisher checks the recorded owned root and exact 40-name set, then copies and verifies those owned files without invoking the failed observer or reopening original package paths.

A later corrective observer accepted all 262 selected trees under the same method limit after the ancestor guard was improved. Its data and the four-case regression are published separately. That success does not change this attempt's failed status. Neither attempt establishes archive provenance, runtime import closure, private input copying, tool or package execution, package ownership, installed-app acceptance or full-goal completion. The 735.324 ms pause and the full 37-group goal remain open.
