# Extended Source Verification

The signed source at `a8a7f128` has 7,645 distinct passing tests out of 7,656 across the default run and targeted checks. Eleven cases remain skipped and three test files were held. The 25 additional passes cover 14 runtime cases, five offscreen artwork checks, four local checks and two bundled-command cases. [Case list](proof.json)

The isolated preview passed in each paired offline run. In both runs Kaomoji failed while checking consecutive mock copies. The original test passed when run on its own, including its timeout and recent-items checks. A separate diagnostic version also passed. The reason the paired invocation differs is unresolved. All copy and paste operations here used test callbacks. [First paired run](evidence/paired-one.json) · [Second paired run](evidence/paired-two.json) · [Original Kaomoji test alone](evidence/original-alone.json)

The runtime, artwork and local test groups released their observed processes, and their three private scratch directories were removed after exit. The offline attempts also released all observed processes. [Group cleanup](evidence/source-cleanup.json) · [Paired-run cleanup](evidence/offline-cleanup.json)
