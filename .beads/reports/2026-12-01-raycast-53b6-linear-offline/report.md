# Signed Linear Cleanup With Synthetic Data

The signed `53b6e224` SDK and bundled Node passed eight offline checks. These covered confirmed synthetic revocation, unconfirmed HTTP 401, shutdown during a held query, and preservation of the private root when retirement cannot be proved. Three local-page tests verified owner fencing and single use. The HTTP 307 check recorded one attempted revocation, kept the status private and sent one request.

All six observed processes retired and the private test data was removed. The test used synthetic tokens and loopback only. The September warning’s original cause and live provider revocation remain unresolved. [Offline Evidence](proof.json)
