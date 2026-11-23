# Open With Search, Paging and Retry

With 131 test applications, the signed Open With chooser displayed pages of 64, 64 and 3, found the final entry by name, and recovered from a failed lookup through Try Again.

The check launched a first-party extension from TockLauncher search. It ran the signed 8740c9b9 renderer and SDK worker with a controlled application catalog. Three local launcher resources loaded. The fixture issued three suitable-app requests for the same private path.

| Interaction | Visible Result |
| --- | --- |
| Next Applications twice | The three pages contained all 131 distinct application names in order. |
| Previous Applications | The chooser returned to the 64 entries on the middle page. |
| Search from the middle page | The final application appeared alone. An absent name showed No Matching Applications. |
| Hold a lookup, then fail it | The chooser showed Loading… followed by Applications Unavailable. |
| Try Again | Loading… appeared again. A successful reply with zero results showed No Applications Found. |
| Back | The original Detail returned after the unsuccessful search and again after retry, in the same command session. |

The launcher projected 23 frames. The fixture recorded zero application-opening calls. The browser closed, all 6 observed processes exited and the private profile was removed. macOS catalog results, installed-app rendering and physical input have separate checks. [Renderer and worker result](evidence/renderer-and-worker.json) · [Process record](evidence/processes.json)

Three earlier attempts are preserved. The first lacked a renderer subscription. The second reached the worker readiness deadline before the child emitted output. Its cause remains unknown. The third cleared the search, sent Escape and stayed on the first page. The passing check clicked the visible Back control. Each attempt has a separate cleanup record. [Earlier results](evidence/earlier-attempts.json)
