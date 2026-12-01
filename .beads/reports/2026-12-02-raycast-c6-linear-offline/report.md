# Offline Linear Cleanup on Signed C6

All eight cases passed on the signed c6c4b2d3 worker using its bundled Node, exact worker files, synthetic extension archive and 12 host inputs matched to the product commit. The cases cover token cleanup after a read, a synthetic 401, shutdown during a pending read, retirement before deletion and the ownership checks for a one-use page. The 307 case sent one loopback POST to /revoke and kept the diagnostic out of the renderer. All six observed processes stopped and the private run directory was removed. [Proof](proof.json)

The initial run passed seven cases before an extra equals sign in the generated test binding prevented the last case from loading. All four observed processes stopped and the empty scratch directory was removed. The corrected run passed all eight cases. [Initial Process Receipt](evidence/initial-processes.json)

The September receipt retains a generic cleanup warning. Its temporary records are gone, and the October 401 belongs to a separate run. The historical warning’s cause and live provider revocation remain unverified. The tests used synthetic responses and loopback only. [Historical Evidence](../2026-12-01-raycast-dd11-linear-historical-evidence/report.md)
