# Corrected Artwork Release Candidate

Source d9fd4fd5 passed 7,674 cases. The total includes 38 approved opt-in cases and both checkout-dependent rechecks. Eleven cases skipped and three test files stayed held. The four artwork regressions passed in the full run. Both rechecks matched 120 inputs to the candidate before they ran. All 250 cited cases passed, and the audit rechecked 629 links and four changed cited lines. [Verification](proof.json)

Two production builds matched across 208 outputs. The ad hoc Mac package passed strict signature verification and readback of all 3,896 archive files. It matched 149 production files and one notice inventory after the build-path substitution. All four command-line resources, 51 notice paths, 50 signature resource hashes and 277 Lucide module hashes matched.

The first build preflight found private test state in the cloned source archive. The verified state was moved aside and the retry passed. All monitored processes stopped, the four opt-in fixture roots were removed, and both copies of the private test state were retired. The corrected candidate is retained for the installed matrix. Live Mac and iPad acceptance, provider authorization and normal release signing remain open.
