# Fixed-Source Compatibility Test Results

The `0a3fbf12` source and targeted rechecks now have **7,645 distinct passing tests out of 7,656**. Eleven tests remain skipped, and three test files are held separately. All four failures from the original default run have separate passing rechecks. The original default log and results remain available. [Results and remaining skips](proof.json) · [Earlier rechecks](../2026-11-24-raycast-installed-bundled-action-order/report.md)

The 36 additional passes exercise 27 extension and launcher behaviors, five offscreen artwork cases, and four local integration cases. One local case verified that an activation stayed live beyond a five-minute idle interval. Each named case matched a distinct skip in the original test run. No held file was run. [Extension and launcher tests](evidence/core.tap.gz) · [Artwork tests](evidence/artwork.tap.gz) · [Local integration tests](evidence/local.tap.gz)

The three groups exited normally. The supervisors observed 81, 43 and 97 processes respectively and verified that each group retired. Their private temporary directories were removed. An initial runner stopped before launching any test because its environment builder used the wrong variable name. [Test plan](evidence/test-plan.json) · [Group cleanup](evidence/core-cleanup.json)
