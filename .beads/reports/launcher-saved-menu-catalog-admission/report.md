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

The compact fixture isolates receipt savings with real file hashing. The signed-app run below exercised an equivalent full-size roster in Electron.

## Full-Size Signed Electron Check

The private signed Electron arm64 app included the rebuilt Main bundle. The archive comparison verified that `dist/main.js` was the only changed payload among 3,895 files. The native reader and renderer matched the preceding signed app. Both signing and deep strict verification passed. [Package Receipt](signed/package-proof.json) · [Archive Comparison](signed/package-static.json)

The run used a source-matched instrumented restore module inside the signed Electron Main process and real AppKit status items. The separately seeded inert roster contained 64 current menu bundles of 16,773,120 bytes each and 3,292,041,188 bytes across the full fixture. Eight native batches authenticated all 64 menus. Every normalized button payload matched the prior signed run, each item closed once, and no command child started. [Button and Timing Receipt](signed/buttons-and-timing.json) · [Fixture Receipt](signed/fixture.json)

| Observed Phase | Earlier Signed Run | Candidate Signed Run |
| --- | ---: | ---: |
| Longest event-loop gap | 462.41 ms | 384.04 ms |
| Synchronous validation and publication | 406.98 ms | 330.13 ms |
| Final validation | 277.72 ms | 214.94 ms |
| Last native return to publication | 93.22 ms | 59.96 ms |
| Native publication | 129.26 ms | 115.19 ms |
| Time from proof close to next observer tick | 47.67 ms | 44.98 ms |

Each signed column represents one run on an equivalent independently seeded fixture. The staged comparison above isolates catalog receipt reuse. The signed sample still contains a roughly 384 ms pause. The performance issue remains open. [Earlier Signed Trace](../launcher-saved-menu-restore-timeline/report.md) · [Candidate Trace](signed/terminal.json)

The app and supervisor exited normally. All 15,424 protected files matched. The run recorded zero focused proof windows, failed requests, renderer errors, or remaining owned processes. The private profile, supervisor, roster, and proof-module roots were removed after verification. [App Receipt](signed/app.json) · [Supervisor Receipt](signed/supervisor.json) · [Retirement Receipt](signed/retirement.json)
