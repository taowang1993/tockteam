# Finder and Command-Link Readiness

The signed 8d526576 candidate used the ordinary TockTeam bundle identity and ad hoc signing. Both checks reused the existing package. [Signed Package](evidence/signed-package.json)

## Finder and Reveal

All three samples matched and both invalid launch requests were refused. The signed helper independently refused a different app identity, a stale Finder target and an unexpected path field. The host reported the stale target as unavailable. [File Check](evidence/finder-readiness.json) · [Signed Helper](evidence/finder-native-guards.json)

The first wrapper expected the previous installation’s claim marker to be absent. A repeat of the two refusals verified that the previous marker retained the same identity, contents and timestamp. The fixture staging and first wrapper’s scratch cleanup are recorded. Live Finder selection, Reveal and Automation results remain open. [Refusal Recheck](finder-proof.json)

## Command Links

The cold and warm preparations verified the two unchanged default-handler records. Four invalid requests were refused before staging. The signed bundle’s Node worker reached the intended view target in a private fixture and recorded the expected marker. The first attempt stopped before the test because the wrapper supplied the checkout’s Node path. The successful retry used bundled Node and the current state binding, with identical test bytes. [Pair Readiness](evidence/command-link-file-readiness.json) · [Bundled Worker](evidence/command-link-worker.json) · [Runner Correction](evidence/command-link-worker-correction.json)

The ready pair requires fresh interactive approval. A successful cold run, exit and cleanup are prerequisites for the warm run. Actual link delivery and the live handler comparison remain open. [Command-Link Proof](command-link-proof.json)
