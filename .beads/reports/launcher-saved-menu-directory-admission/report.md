# Directory Admission During Saved-Menu Restore

Commit `0a74d4b1` binds the opened directory to the first pathname observation. The previous walk repeated the metadata read and could accept an ancestor replaced between those reads. The regression tests recorded three reads and accepted a replacement on the old code. They recorded two reads and refused the replacement after the change. The walk still checks the opened descriptor and the pathname after opening. All 132 focused tests and TypeScript passed. Parent and independent reviews applied all three review references and found zero material issues. [Failing Checks](red.txt) · [Verification](verification.json)

The staged Node comparison used one compact 64-menu fixture, eight calls to the same ABI-6 native file reader per restore, and simulated menu buttons. Each arm warmed up once and ran seven timed rounds in alternating order. The metadata counts come from the warm-up rounds. The timed rounds ran without the metadata counter. All 16 rounds produced the same 64 placeholder wires and closed every button once. The 8,643-file fixture matched its inventory before removal. [Probe](probe.mjs) · [Raw Comparison](comparison.json)

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Final-pass JavaScript pathname metadata reads | 26,794 | 24,482 |
| Reads of the catalog directory | 2,000 | 1,550 |
| Median final validation | 125.45 ms | 125.79 ms |
| Median longest event-loop gap | 126.00 ms | 126.38 ms |
| Median total restore wall time | 343.00 ms | 336.78 ms |

The duplicate reads are gone. The median pause stayed near 126 ms in this fixture. The last full signed Electron check still measured a 384.04 ms event-loop gap, including 110.27 ms in native menu updates and 2.35 ms in their constructors. The restore pause remains open. [Signed Restore Trace](../launcher-saved-menu-catalog-admission/report.md)
