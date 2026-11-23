# Raycast Compatibility Source Suite

Across the default run and scoped rechecks, 7,625 of 7,638 distinct tests passed. Thirteen remain skipped. The project’s TypeScript test command selected 1,084 of its 1,087 files. Three files remain outside this run. The tested source was 0ec1988e, used for the signed Mac arm64 build of TockLauncher 0.1.14. [Results and remaining skips](proof.json)

| Run | Result |
| --- | --- |
| Default suite on the source archive | 7,586 passed, three failed and 49 skipped. The run exited with status 1. All 4,008 observed processes stopped. |
| File-mode check | Passed after the new temporary directory was assigned the invoking user’s primary group. The original macOS directory was in group wheel, which prevented the fixture from preserving a requested file mode. |
| Historical process and gallery checks | Both passed in the canonical checkout. One needed Git metadata and the other needed its recorded screenshot paths. All 120 relevant inputs matched 0ec1988e before and after the checks. |
| Extension worker, local fixtures and artwork | All 36 previously skipped cases passed with their declared inputs. They comprised 27 worker cases, four local cases and five offscreen artwork cases. |

The default test pass count and raw exit status are preserved. Each scoped pass replaced exactly one matching failure or skip. All 1,087 test inputs and all 208 build files retained their verified contents throughout the default run. [Default test output](evidence/default.tap.gz) · [Checkout rechecks](evidence/checkout-result.json) · [File-mode recheck](evidence/file-modes-result.json)

The first archive preparation stopped because the Git archive normalized private read permissions. The corrected preparation checked the Git executable bit and the actual contents. An initial gallery preflight treated a directory link as a file. The corrected check compared the directory and its tracked contents with the source commit. Neither preflight started a test. [Archive preparation](evidence/preparation.json) · [Temporary data](evidence/temporary-cleanup.json)

The three held files cover native effects, native menu build and graph contrast. The signed Electron app still needs a normal installed launch on this revision. The native keyboard, VoiceOver and browser checks remain open.
