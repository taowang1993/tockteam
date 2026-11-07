# Saved-Menu Catalog Checks

Commit `151a39e3` shares the opening catalog receipt during each of the two synchronous validation scans. Each keyed member still validates its receipt, directory, and namespace and rereads the base receipt before admission. The namespace scan opens a fresh base after the native reads. The controller checks the entire usable roster on the same turn before it allocates any native buttons.

The public restore regression exposed a redundant catalog open between two member reads at `b16dfdd5`. It passed after the change and verified the exact receipt order, same-turn publication, and one close per button. Two fault controls changed the catalog token during the native read and after the last member receipt opened. Each refused the entire restore. The focused run passed 162 tests with eight opt-in skips. TypeScript passed. Parent and independent reviews applied the code-simplification, security-and-hardening, and performance-optimization references and found zero material findings. [Verification Commands and Results](verification.json)

## Paired Controller Measurement

The probe used staged Node 24.20.0, the actual catalog and Desktop controller, and the same ABI-6 checked-read addon from the signed `256f364d` app. Each run verified eight native batches of eight installations, with 127 files per installation. The 64-installation fixture held 907,877 bytes across 8,643 files. Button creation used an in-memory port. Each arm warmed up once, then ran seven measured rounds with alternating order against the same fixture.

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Base receipt opens during final validation | 256 | 130 |
| Member receipt opens during final validation | 128 | 128 |
| Median final validation | 162.32 ms | 149.13 ms |
| Median time to first native read within final validation | 25.78 ms | 18.96 ms |
| Median time after last native read through final validation | 64.93 ms | 58.46 ms |
| Median longest event-loop gap per round | 162.90 ms | 149.67 ms |
| Largest observed gap across measured rounds | 227.24 ms | 206.85 ms |

The candidate had a smaller maximum gap in six of seven pairs. The medians represent separate distributions. Every round matched the same 64 button payloads after normalizing generation counters and closed every button once. The fixture's file identities and bytes matched its pre-run inventory before removal. The staged Node process finished normally. [Paired Probe](probe.mjs) · [Raw Samples and Cleanup](comparison.json)

The compact fixture isolates receipt savings with real file hashing. Full-size signed Electron restoration and AppKit presentation still need a paired check for this source. The roughly 400 ms signed-app pause tracked in `tockteam-qwzg.8.13.8.1.9` remains open.
