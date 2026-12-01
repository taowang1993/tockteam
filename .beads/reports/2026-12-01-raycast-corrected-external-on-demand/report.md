# Corrected Mac Selection and Paste Readiness

The ordinary ad hoc signed `d9fd4fd5` app passed signature, archive, helper and fixture checks with both prepared test receivers. All four invalid launch requests were refused. The previous and current runners share a single reservation for the receiver pair, and both directions of the reservation test passed. The launcher copy is created on demand for a live check with fresh operator approval. [Readiness Check](evidence/readiness.json) · [Shared Reservation](evidence/receiver-reservation.json)

In a separate background check, the production selection helper recognized the stale test certificate and the host reported “The captured selection target is unavailable”. The target was an owned test process with a deliberately impossible start time. The helper stopped before accessing any focused element or selected text. A live selection-specific Accessibility denial requires a test process without Accessibility permission. [Native Preflight](evidence/native-preflight.json)

All 7 file-check processes and 5 selected-text preflight processes retired. The monitors removed both scratch directories. Native selection, Paste, and the selection-specific denial remain open. Earlier operator results retain their original revision.
