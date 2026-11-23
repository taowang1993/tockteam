# Source Tests for the Fallback Pointer Fix

The reconciled result for `8740c9b9` is **7,635 distinct cases passed and 11 skipped**. The suite ran 1,084 of its 1,087 tracked TypeScript test files. Three held files remain outside this run.

| Run | Result |
| --- | --- |
| Default source archive | 7,596 passed, one failed, and 49 skipped. The new pointer test passed. |
| Checkout-specific gallery test | The archive lacked the gallery capture metadata at its canonical location. The same test passed against the checked target inputs at the original checkout path. A second historical control passed again and is counted once. |
| Optional tests | 27 worker cases, four local fixture cases, and five native artwork cases passed. |
| Bundled commands | Google Translate’s startup preview and Kaomoji Search passed with outbound networking disabled for their extension workers. |

The default run exited with code 1. Its result and TAP are preserved. The later checkout and optional results supply separate evidence for the combined count. The source files and distribution files checked before and after the default run kept their original bytes. [Default run](evidence/default-result.json) · [Checkout comparison](evidence/checkout-control.json) · [Individual rechecks and remaining skips](proof.json)
