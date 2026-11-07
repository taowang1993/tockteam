# Saved Menu Restore Timing on the 64-Menu Roster

One fresh ordinary-I/O run completed under scope 05 at `3be75ef0`. Three probe restores and three matched ordinary restores each produced the same 64-button output and closed all 64 simulated controllers. The stable output hash covers the serialized snapshots with their generated identifiers omitted.

## Final Authentication and Publication

| Round | Final Span (ms) | Checked Reads (ms) | Digest (ms) | Simulated Publication (ms) | Other Final Work (ms) | Read and Digest Share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 646.330 | 209.027 | 317.087 | 2.919 | 117.298 | 81.4% |
| 2 | 736.888 | 255.899 | 318.924 | 2.928 | 159.137 | 78.0% |
| 3 | 677.219 | 231.145 | 319.276 | 2.794 | 124.004 | 81.3% |

All 579 spans in each probe sample were checked for ancestry, order, containment, nonoverlap and exclusive-time accounting. The individual medians were 23.518 ms for catalog lookup, 24.551 ms for namespace verification, 5.357 ms for trust, and 45.382 ms for saved-state validation. The individual medians describe different order statistics. The per-round columns partition the final span.

The elapsed time outside the measured digest interval was 329.244–417.964 ms across the three rounds. Checked reads alone occupied 32.3%–34.7% of the final span. The clock starts after the final discovery yield and ends after the final currentness check. Discovery contributes to the whole-restore timings below.

## Whole-Restore Timing

| Round | Path | Wall (ms) | Maximum Event-Loop Gap (ms) |
| --- | --- | ---: | ---: |
| 1 | Ordinary | 1380.425 | 638.784 |
| 1 | Probe | 1348.640 | 646.618 |
| 2 | Probe | 1573.932 | 737.181 |
| 2 | Ordinary | 1651.254 | 793.606 |
| 3 | Ordinary | 1693.431 | 788.574 |
| 3 | Probe | 1523.467 | 677.480 |

Ordinary medians were 1651.254 ms wall and 788.574 ms maximum gap. Probe medians were 1523.467 ms and 677.480 ms, respectively. The pairs describe this run’s variation. The ordinary samples reused one module graph while the probe samples each used their own graph. JIT and warmup may contribute to the differences.

## Custody

The sealed roster contained 25,415 files, 329 directories and 3,292,041,188 bytes. It held 64 saved menus and 8,125 private command subtitles. The setup witness restored the ordinary I/O bindings before timing and reported zero open descriptors, file handles or pending operations. All 219 child and 2 supervisor resource checks passed. Exact receipt verification removed the roster and all three probe roots. Actual child exit and close both returned 0. The terminal proof verifies the retained log parts against their original 228,708-byte stream.

Scope 05 ran once. Scopes 01 through 04 were superseded during review. This run used staged Node with simulated controller ports. The next measurement is an isolated Electron main baseline for the checked file and digest intervals and real controller publication. The product restore pause remains open.
