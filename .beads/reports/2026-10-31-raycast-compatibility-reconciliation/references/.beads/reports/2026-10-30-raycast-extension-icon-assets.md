# Bounded Launcher Icon Preparation

The new Host-only image service prepares symbols and original PNG artwork through
injected renderer/catalog dependencies. It caches prepared pixels by symbol/tint
or the hash of admitted PNG content. The cache never holds installation approval,
command state, paths or execution authority. Fresh inventory and action admission
remain the caller's responsibility.

The pixel LRU is bounded to 256 entries and 16 MiB of encoded image data. At most
eight unique jobs are pending; duplicate requests share one service-owned job.
Each caller independently checks currentness before and after work, so retiring
one caller does not poison another caller's identical image request. Returned
pixels pass the canonical 80 × 80 PNG boundary. Rendering errors expose fixed
text and failed pixel results are retried. The lazy packaged-renderer factory
memoizes unavailable construction for this app lifetime; it does not hot-reload
the native runtime.

Each inventory scan has an independent 8 MiB encoded-output budget and at most
8,320 unique input attempts: 64 owned catalog slots plus legacy, each subject to
the existing 128-file bound. A repeated input consumes neither another slot nor
another byte charge, including concurrent duplicates. Prepared images remain
usable after exhaustion, which prevents further new work. Bad artwork stays a
soft failure for that scan and may retry in a new scan. Input is cloned and
sanitized before hashing or rendering; no filesystem reader exists in this service.

Synchronization snapshots the existing per-extension preference key. Reset and
stale-override pruning publish before the first await. Cached valid choices can
publish immediately; missing choices warm sequentially, with a generation check
and fresh preference read before final publication. Successfully warmed current
choices are retained in a separate bounded 128-record active map, so original
artwork cannot evict a selected icon while warming continues. Unknown imported
symbol names retain their saved preference and fall back to original appearance.
The service never rewrites preferences.

Catalog loading is lazy and once per service with an owned AbortSignal. Closing
aborts discovery, clears prepared state, publishes an empty map and awaits the
bounded pending image/catalog promises. Late completions cannot cache or publish.
These lifecycle checks use injected dependencies; actual OS/native teardown still
requires the guarded Mac route.

Total confirmed findings: **3**, all fixed.

1. **P2 — Concurrent duplicate artwork consumed multiple scan-budget charges.**
   Path: `src/launcher-extension-icon-assets.ts`. Two callers shared one render
   but initially incremented attempts and encoded bytes twice, dropping a valid
   later image below the intended unique-input allowance. A public test failed
   at the 8,320-input boundary. A bounded attempted-key set and a post-await
   prepared-image lookup now charge once. The unchanged RED and separate byte
   boundary checks pass, including overflow and no-new-work assertions.
2. **P2 — LRU churn could discard a chosen icon before synchronization published.**
   Path: `src/launcher-extension-icon-assets.ts`. While a second symbol awaited
   work, 256 original images evicted the first successfully warmed symbol; final
   publication omitted it. The deterministic public test failed with only the
   second choice visible. Current-generation results now enter the bounded active
   map before warming continues, without intermediate publications. Both choices
   survive the unchanged LRU-churn test.
3. **P3 — The initial scan test expected canonical input bytes to change before
   rendering.** Path: `tests/launcher-extension-icon-assets.test.ts`. A canonical
   PNG should be copied unchanged; metadata stripping changes annotated packets.
   The corrected fixture checks different Buffer identity and equal canonical
   bytes, with separate sanitization and renderer-output assertions.

The initial positive tests failed against the inert API scaffold: synchronization
returned no icon and a scan returned `undefined`. Raw initial and two subsequent
regression receipts are preserved alongside this report as
`2026-10-30-raycast-extension-icon-assets-red.tap`, `-duplicate-red.tap` and
`-lru-red.tap`. Their failures were not replaced with passing output.

Parent final verification passed **43/43**, with no failures, skips or
cancellations; TypeScript and whitespace checks exited 0. The service contributes
15 tests covering lazy resources, shared jobs, owner retirement, all cache/scan
limits, LRU access ordering, failures/retry, unknown names, settings races,
synchronous reset and close. The encoded-cache test uses a valid canonical PNG
with empty IDAT chunks, making the 16 MiB budget bind before the entry cap.
Other selectors cover its PNG, inventory, native-adapter and core boundaries.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-extension-icon-assets.test.ts tests/launcher-extension-icons.test.ts tests/launcher-extension-icons-core.test.ts tests/user-raycast-launcher-artwork.test.ts tests/launcher-mac-symbol-renderer.test.ts tests/launcher-mac-artwork-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining findings
and freshly passed 15 service tests plus TypeScript. Reviewed source SHA-256:
`5cf9f613189d04ff37a1985072aa92ee4e42cf091d4fdfd0db6be813ddf7c540`.
Reviewed test SHA-256:
`f240e0ad2d7b86991ac39ac9bb45cd00f2031323449a18cdf42e195803f9980d`.

This closes only source child `.10.3.3.5`. Main/provider wiring, real scan-handle
disposal and the picker remain separate work. All tests use fake native and
catalog dependencies; no OS metadata reader, addon, AppKit, Electron, browser,
GUI or installed app was invoked. Actual pixels and native lifecycle remain open
under `.10.3.3.3` and `.10.3.2.2.2`; the extended-display tool is unavailable.
No product build, package, stage refresh, new dependency, Tinycast code/artwork,
user-profile change, worktree or push occurred. The last product CPU build remains
nickname-only `d229959e`. The full 37 groups / 131 clauses / three exclusions,
735.324 ms pause, outer proof and native/provider/fidelity/installed/release/human
gates remain open.
