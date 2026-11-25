# OAuth Cleanup Warnings in the Signed Runtime

The signed `0a3fbf12` SDK and production command manager passed all 15 simulated Linear cleanup cases. In the mixed HTTP 200 and 401 case, the manager reported two attempted revocations, one confirmed and one failed. It reported HTTP 202 as unconfirmed. Each case produced exactly one cleanup warning. The launcher received neither the test tokens nor the private diagnostic fields. [Results](proof.json) · [Test output](evidence/test-output.txt)

The command manager accepted a valid split diagnostic, ignored malformed and stale-session data, and preserved the warning even when no diagnostic arrived. All 15 command processes retired. The supervisor observed 19 processes overall, confirmed none were left, and removed the temporary test profile. [Process record](evidence/supervisor.json)

This adds signed-runtime evidence for clause 108. Live Linear revocation, the historical warning and Keychain verification remain open.
