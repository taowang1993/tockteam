# Saved-Menu Restore in the Production Width Package

The private signed candidate **b5b13a45** includes the final-width cold placeholder and the directory admission fix. Its Main and native addon were the only packaged ASAR payload changes. The build worker verified the complete Electron and runtime inputs before and after assembly. The signed runtime, CLI and branding matched the prior package. The first assembly’s post-check exposed that Electron Builder rewrites an in-memory config value. The retry isolated the config and completed in a fresh private directory. [Static Inspection](evidence/package-static.json) · [Signed Package Proof](evidence/package-proof.json) · [Build Retry](evidence/build-retry.json)

The prior signed **5d3eb100** and candidate each ran the same restore harness with their packaged production addons and separately sealed copies of the same fixture. Each pass verified eight batches of eight commands before publication. All 64 normalized placeholder wires matched across the two apps, each status item closed once, and all click, tracking, open and send counters stayed at zero. Both apps and supervisors exited. The run was app-scoped and inactive. [Harness Parity](evidence/harness-parity.json) · [Retirement](evidence/retirement.json)

| Measured Part | Prior Signed App | Candidate |
| --- | ---: | ---: |
| Longest Observed Event-Loop Gap | 385.44 ms | 396.67 ms |
| Final Validation and Publication | 359.64 ms | 351.05 ms |
| Final Validation | 244.78 ms | 254.88 ms |
| Native File Reads | 147.57 ms | 120.31 ms |
| Native Publication | 114.86 ms | 96.17 ms |
| Portion of the Longest Gap After Teardown | 20.19 ms | 39.54 ms |
| Restore Wall Time | 1625.99 ms | 1676.69 ms |

The timings are one sample per package. The candidate spent 18.68 ms less in publication and 10.10 ms more in final validation. The portion of the gap after teardown was 19.35 ms longer. The earlier paired AppKit comparison isolates the width effect. Ordinary startup, physical menu presentation and the remaining restore pause are separate acceptance items. [Timings](evidence/timings.json) · [Paired AppKit Comparison](../launcher-saved-menu-cold-width-comparison/report.md)
