# File-Cache Cost of Verifying the 64-Menu Fixture

The ordinary verifier added about **3.03 GiB of file-backed pages** in each of two passes. The same verifier with the existing per-file cache hint changed file-backed memory by less than **1 MiB** in both passes. Process RSS grew by about **108 MiB** in all four passes. The file-cache result distinguishes the read policy from Node's buffer allocations in this comparison. [Verification](verification.json)

| Pass | Read Policy | Change in File-Backed Memory | Loss of Free Memory |
| --- | --- | ---: | ---: |
| 1 | Ordinary | +3.03 GiB | 1.34 GiB |
| 2 | Cache Hint | +0.02 MiB | 0.29 GiB |
| 3 | Cache Hint | −0.27 MiB | 0.49 GiB |
| 4 | Ordinary | +3.03 GiB | 2.45 GiB |

Each pass used a separate synthetic copy with the real fixture's 25,415-file layout and exact file sizes. All four copies totalled 3,292,041,188 bytes each and produced the same normalized content digest. The current verifier matched every expected file and directory identity and every content hash in both modes. The hint ran on 196 owned bulk read descriptors in each cache-hint pass. The read hook was restored and all four roots were verified and removed. [Verification](verification.json)

This establishes the cost of the verifier's ordinary reads on matching inputs. The signed comparison still needs measurements on the real fixture. Use the same file and directory authentication in a separate verifier process, with the cache hint confined to that process and ordinary I/O inside Electron. [Previous Host Refusal](../launcher-saved-menu-overlap-host-headroom/report.md)
