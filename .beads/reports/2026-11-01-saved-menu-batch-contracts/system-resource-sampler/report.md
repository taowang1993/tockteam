# Saved-Menu System Resource Sampler

The private sampler now maps the pinned Node resource APIs to the existing resource guard, preserves successful readings when another query fails, and keeps the original query functions after import. Fourteen small injected-binding controls passed. One separately reviewed read-only preflight on the real repository/cache volume passed the unchanged policy. This is a finite preparation checkpoint for `tockteam-qwzg.8.13.8.1.9.2.2`.

The 735.324 ms product pause remains unresolved. The full 37 groups, 131 clauses, three exclusions and approved extra controls remain incomplete. No driver, large fixture, addon, benchmark, product build, app or installed verification was run here. The inherited compatibility ledger remains byte-for-byte unchanged at 277 verification entries and 1,057 source pins.

## Implementation and Boundaries

The private `saved-menu-snapshot-system-sampler.mjs` reads process available/constrained memory, OS free/total memory, all five process memory-usage fields and available filesystem bytes. Disk arithmetic uses BigInt `bavail * bsize`, the blocks available to an unprivileged user, and refuses a result above the safe integer range. Own data properties on actual StatsFs-style class instances are supported; inherited values, accessors and proxies do not become readings.

Each query is independent. A failed query leaves its fields null and retains a bounded diagnostic; other queries continue. At most ten frozen failure wrappers can result. Diagnostic messages/code are extracted from own string data without calling getters or serialization hooks, clipped to 1,000/64 code units. The original cause stays by reference in a non-enumerable property; this does not bound or freeze the cause's object graph. The existing resource guard refuses missing or invalid required values.

The three process functions are validated and captured at module evaluation, then called with the original receiver. Filesystem and OS query references are captured too. This assumes import before any earlier code replaces those functions. It is not a Node-builtin tamper sandbox or a general plugin/async-probe API.

The sampler itself validates only a lexically canonical absolute path. The separate preflight brackets the fixed repository and `.cache` directory with realpath and device/inode/UID/mode checks. Matching endpoint identities provide diagnostic provenance; they do not establish a continuous race proof, deletion authority or a future fixture's custody.

## Runtime Verification

All controls used the staged Node 24.20.0, arm64, ABI 137, V8 `13.6.233.17-node.53`. The independently saved full-byte Node hash receipt is `9506ba`, exit 0, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

Three genuine private runtime cycles are retained:

| Behavior | RED | GREEN |
| --- | --- | --- |
| Map available filesystem blocks to bytes | `5ce90f`, exit 1 | `740acf`, exit 0, 1/1 |
| Preserve completed readings and original disk-query failure | `7d7774`, exit 1 | `ad576f`, exit 0, 2/2 |
| Keep original process functions after later binding replacement | `5c5151`, exit 1, three replacement getters ran | `3e4684`, exit 0, 3/3, zero replacement getters |

The first cycle began with an honest new API scaffold. Each RED reached the intended assertion. No missing-module, syntax or setup failure is counted as behavioral RED.

Intermediate `d9ab59` exited 1 before sampler import because an overbroad test regex matched process API names inside diagnostic strings. Its actual tool output was truncated and is retained exactly as returned, with two harness failures. The next frozen attempt changed only that injection guard; its behavioral assertions were byte-compared with the RED test. This is not an additional sampler defect or clean GREEN receipt.

The final two exact selectors in `saved-menu-sampler-coverage-01.noindex` passed **14/14**, zero failed, skipped or cancelled (`2b043e`, exit 0). They cover complete mapping, independent scalar and memory failures, accessor/proxy/inherited rejection, actual class-shaped filesystem records, BigInt zero/invalid/exact-safe-limit arithmetic, invalid-path refusal before probing, diagnostic bounds/hooks, the ten-failure bound and function-binding validation. All resource APIs in these controls were replaced before import. Root corrected two mechanical draft assertions and stale pins before the draft's first execution; those draft edits are not runtime REDs.

The selected command was:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u ELECTRON_RUN_AS_NODE NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 work/saved-menu-sampler-coverage-01.noindex/saved-menu-snapshot-system-sampler.test.mjs work/saved-menu-sampler-coverage-01.noindex/saved-menu-snapshot-system-sampler-boundaries.test.mjs
```

## One Real Read-Only Preflight

After independent review, exact external source/manifest verification `8cefc6` exited 0. Frozen manifest SHA-256: `72155aa4576e94a557bef1b06c4270b517614dc57055f8bca1c476691bdf7b22`. The preflight then ran once (`61a9bf`, exit 0), with one actual reader invocation and no API failures. Repository/cache endpoint identities matched on device `16777234`; the cache inode was `2089500` and UID `501`.

| Reading | Bytes |
| --- | ---: |
| Available Memory | 25,067,667,456 |
| Free Memory | 791,838,720 |
| Total Memory | 68,719,476,736 |
| Process RSS | 53,657,600 |
| Available Disk Space | 495,847,477,248 |
| Process Constraint | 0 — unknown |

The guard passed the original 4 GiB available, 512 MiB free, 8 GiB total, 2 GiB maximum RSS and 12 GiB disk limits; zero constraint remains unknown. These are one process's point-in-time estimates, with no reservation or inference about a later workload.

The preflight's exact command preserved the caller's HOME and supplied a minimal environment. Startup preload/coverage variables were absent, compile cache disabled and Node exec arguments empty. macOS additionally supplied `__CF_USER_TEXT_ENCODING`, recorded in the actual result. The tool emitted its bounded report to stdout and created no fixture or child process.

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node work/saved-menu-resource-preflight-01.noindex/saved-menu-system-resource-preflight.mjs
```

## Review Findings

**Confirmed findings: 1 historical private-tool P2, resolved; 0 current confirmed findings.** Initial review, correction addendum and preflight review applied code simplification, security/hardening and performance references. Root read all three references, source, tests and saved results.

1. **[P2] Mutable process-method lookups could execute replacements** — private sampler, original lines 6 and 44–48. A method replaced after import changed which query ran. Capturing validated function references and the original receiver fixed it. The actual `5c5151` → `3e4684` regression and final 14 controls verify the fix. This was a private preparation-tool finding, not a product finding.

Preflight environment checks were strengthened during static review, before any preflight execution. The final reviewed CLI starts under the stated minimal environment; an entrypoint assertion cannot undo startup effects from a wrongly launched process.

## Remaining Work

Driver composition, resource sampling cadence, deadline enforcement, checkpoint placement, actual owned-child custody and cleanup completion remain unverified. The driver must preserve partial evidence and run cleanup outside a failed resource/deadline guard. Its instrumentation must be equivalent across all three comparators and included in end-to-end timing, or its durability claim must be explicitly narrower.

Small driver/custody controls and a separate independent launch GO remain required before a large fixture, real addon load or performance comparison. The existing resident-attempt refusal and limited 128 MiB throughput result remain unchanged. Product integration, native/visual/fidelity/provider/installed/release/human acceptance and the full goal remain open.
