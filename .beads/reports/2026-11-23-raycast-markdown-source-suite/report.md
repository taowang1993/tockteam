# Source Suite for Detail Markdown

TockLauncher was tested at `bf68cb1b`, the source used to build the signed Mac package. Across the default run and scoped rechecks, 7,630 distinct tests passed, 13 remained skipped and 0 failures remained. The default run selected 1,084 of 1,087 TypeScript test files and passed all five new Markdown regressions. [Machine-readable results](proof.json)

| Check | Result |
| --- | --- |
| Private Mac installation | The staged app matched the signed source bundle and archive. The app was closed throughout. |
| Default source suite | 7,593 passed, 1 failed and 49 skipped. The test process exited with status 1. |
| Checkout recheck | The gallery test passed at its recorded screenshot paths in the canonical checkout. All 119 verified checkout inputs matched the tested source. 1 default failure was resolved. |
| Local extension fixtures | 4 previously skipped tests passed with their fixtures. |
| Extension workers | 27 previously skipped tests passed with their fixtures. |
| Offscreen artwork | 5 previously skipped tests passed with their fixtures. |

The source and all 208 distribution files came from the current build. The DSH runtime fixture came from the previous signed build. The three files held from this run cover native effects, the native menu build and graph contrast. Build tests and installed app checks are tracked separately. [Default test output](evidence/default.tap.gz) · [Signed Mac build](../2026-11-23-raycast-markdown-mac-build/report.md)

The first archive export stopped before testing because the private test helper lacked a filesystem import. The corrected export retained the same committed source and test selection. A staging preflight caught a reference to the earlier package directory before copying anything. The corrected stage verified the current signed package. The owned test processes exited and the temporary fixture directories were removed. [Cleanup record](evidence/temporary-cleanup.json)
