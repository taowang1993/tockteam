# Detail Links and Legacy Open Callbacks

The signed extension worker completed both actions through TockLauncher’s renderer. With the system browser replaced by a test handler, opening the Detail link called the handler once and left the legacy callback untouched. Opening the legacy action called it a second time. The callback stayed silent until the handler finished. It then recorded and displayed the original URL. [Worker output](evidence/worker.log)

| Observation | Result |
| --- | --- |
| Detail link | The renderer sent one action and the worker reported success. |
| Legacy Open while the handler was waiting | The callback record was absent and the launcher showed no callback target. |
| Legacy Open after the handler finished | The worker recorded its callback once, the launcher displayed its exact target, and the action succeeded. |

Five fixture tests passed. They cover the order of the two requests and the validity of the callback record. An initial worker run timed out waiting for the command to load. A second run recorded startup errors separately and allowed the worker its full readiness interval. The original cause of the timeout remains undetermined. The successful run retired its worker and removed its temporary files. [Fixture tests](evidence/fixture-tests.log) · [First worker attempt](evidence/first-worker.log)

The preceding Mac session served the current and legacy Open URLs in the default browser. Only the current callback appeared before that session stopped. The next Mac check opens the untried Detail link first, then the legacy action. It records browser delivery, the extension callback, and the visible result separately. The signed private copy passed its read-only identity and signature-bound checks and is ready for operator approval. [Previous Mac run](evidence/prior-native-proof.json) · [Prepared copy](evidence/prepared-validation.json)

An earlier file-only staging attempt reached the five-minute supervisor limit while macOS verified the temporary app’s signature. The browser stayed closed. The first attempt left an unsealed copy. Before removing it, we verified all 293,015 entries against the signed producer and checked that the copy’s files had stayed within the original run’s change-time window. The signed producer was preserved. [Staging record](evidence/first-stage.json)
