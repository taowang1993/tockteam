# Saved-Menu Directory Open Comparison

The candidate removed **386 directory opens** during the final validation of 64 saved menus. All seven pairs improved final validation, with a paired median saving of **2.56 ms**. The preset threshold was 4 ms. The candidate was set aside. [Paired Results](comparison.json)

The trial resolved a canonical directory before its last checked open. The checked open still used the initially observed identity, a fresh pathname check, a no-follow descriptor and a post-open pathname check. An aliased path still required the physical walk and a final identity-bound open. [Candidate Diff](candidate.diff) · [Node File System Documentation](https://nodejs.org/docs/latest-v24.x/api/fs.html#file-open-constants)

| Warm-Up Final Validation | Baseline | Candidate |
| --- | ---: | ---: |
| All directory opens | 2958 | 2572 |
| Saved-state directory opens | 256 | 128 |
| Catalog root directory opens | 646 | 516 |
| Catalog member directory opens | 512 | 384 |
| Path metadata calls | 15266 | 14880 |

Both arms used the same signed ABI-6 native file reader. Each round checked eight file batches and their eight late revision groups, published the same 64 normalized placeholder wires to simulated buttons and closed every handle once. The catalog and member receipts opened in the same order. The median paired improvement after the last native read was 2.08 ms. The median paired improvement in the largest callback gap was 1.80 ms. The 8,643-file fixture matched its seal before removal. [Probe](probe.mjs)

The focused restore test failed on the original two opening directory opens and passed on the draft. All 175 focused checks, three aliased-path checks and TypeScript passed. The replacement controls refused the entire roster before reading bytes from a substituted directory or file. The first full cohort used the wrong temp location for its macOS /var alias fixture. The corrected run used a new canonical private temp root. [Exact Commands and Results](verification.json)

The comparison used a compact roster with simulated buttons. The sealed full-size Electron restore and its pause remain open.
