# Mac Hash Algorithm Comparison

Decision: **do not add the synchronous CommonCrypto prototype to the product.** It showed no useful improvement over Node's existing native OpenSSL SHA-256 on the finite same-buffer comparison. This does not test a parallel pipeline, filesystem reads, restoration, Desktop painting, or installed performance.

Total confirmed findings: **1 existing open P2**, no new product defects.

1. **P2 — The saved-menu final pass still pauses Main.** Affected path: `src/user-raycast-desktop-menus.ts`. The latest uninstrumented full-restoration maximum remains **735.324 ms**. This experiment does not change source or establish an improved restoration result. Fix status: open under `tockteam-qwzg.8.13.8.1.9`.

## Finite Experiment

The independently written disposable Node-API prototype accepts at most 512 Buffer spans / 17 MiB and hashes them synchronously using the platform CommonCrypto SHA-256 implementation. It reads no paths and starts no threads, processes, GUI, extension command, account operation or native menu. The measurement harness uses the same framing and English-locale path ordering as `digestFiles()`, with 128 synthetic files represented by 256 spans. It verifies three digest vectors and four input refusals, then compares 64 hashes per algorithm in three alternating-order warm samples. Each sample hashes 1,072,020,416 bytes by repeatedly reading the same in-memory buffers; it is **not** a 1 GiB distinct-file or memory-working-set benchmark.

Node/OpenSSL elapsed milliseconds: **369.419, 366.736, 367.658**. CommonCrypto: **367.862, 358.032, 367.048**. Medians: **367.658 / 367.048 ms**, respectively. No confidence interval or broad algorithm/CPU comparison is claimed; these near-equal values do not justify product integration.

Exact inputs and raw samples are preserved in sibling `hash.cc`, `measure.mjs`, and `result.json`. Raw-result SHA-256: `ce202c04a9407b92e26bff3621fe3dc383230db03b76700568223c7872f24313`. Node 24.20.0 SHA-256: `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The compiled prototype remains disposable and is not a shipped asset or production-ready boundary; it is deliberately not added to the build or packaging.

Exact execution used the installed Xcode `clang++`, Node development headers from `.stage/node-runtime/include/node`, `-std=c++17 -O2 -Wall -Wextra -Werror -bundle -undefined dynamic_lookup`, minimum macOS 12, and the installed MacOSX SDK. The resulting private module was loaded only by staged plain Node through:

```sh
.stage/node-runtime/bin/node .cache/raycast-hash-algorithm.noindex-EgzDMX/measure.mjs
```

The measurement wrote its complete `checksPassed: true` receipt and output. The combined shell command subsequently exited **1** because its follow-up `/bin/ps` census was denied (`Operation not permitted`); preserve that failed wrapper outcome. No native process census/descendant-cleanup proof is claimed from that command. Compilation and measurement were synchronous, and the prototype itself creates no asynchronous actor.

## Remaining Scope

A bounded native hash pipeline could overlap hashing with existing checked reads, but it adds lifetime/cleanup complexity and still retains synchronous traversal/validation. No such pipeline or native reader is implemented or accepted by this checkpoint. Fresh full-byte/no-follow/member/namespace/trust/command/state validation, private all-or-nothing publication, cancellation/generation, accepted-live-menu deduplication, and the no-await final pass remain mandatory.

All 37 requirement groups / 131 clauses, exact three exclusions, and native/fidelity/provider/installed/release/human gates remain unchanged and incomplete. This is a rejected optimization experiment, not a product fix, full regression pass, or requirement audit.
