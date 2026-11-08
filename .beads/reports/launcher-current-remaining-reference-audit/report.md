# Final References in the Current Compatibility Comparison

The last **35 source and test references** in the fixed comparison cover 34 clauses in 16 groups. Twelve pointers directly support their recorded behavior. Eighteen support a narrower behavior. Five pointed to the wrong behavior and now have exact replacements. The earlier passes and this review account for **94 of 94** comparison references across all 18 changed files. The pinned compatibility scope stays at 37 groups, 131 clauses and three exclusions. [Current Review](evidence.json) · [Ledger Overlay](ledger-overlay.json)

The review confirmed five outdated pointers and zero product regressions.

1. **P3 · e42** A Grid sizing test pointed to List item accessories. The replacement asserts literal labels, tags and artwork alongside selected Detail. A second case asserts accessory content and keyboard selection in the ordinary List. Both passed. [Accessory Test](/Users/taowang/projects/tockteam/tests/user-raycast-list-accessory-renderer.test.ts:47)
2. **P3 · e8** An Action Panel import pointed to selection callbacks. The replacement queues the visible selected ID or null, with session, screen and item guards. The selection test passed. [Selection Callback](/Users/taowang/projects/tockteam/src/user-raycast-renderer.ts:1719)
3. **P3 · e11** An element declaration pointed to collection loading. The replacement shows that the projected flag governs the accessible loading status. Loading, empty results and retry have separate passing assertions. [Loading State](/Users/taowang/projects/tockteam/src/user-raycast-renderer.ts:1477)
4. **P3 · e153** The icon fallback pointed to Action Panel search and artwork. The replacement pins the fuzzy ranker, no-results state and the renderer’s image creation. The scoped renderer checks passed. [Action Panel Search](/Users/taowang/projects/tockteam/src/user-raycast-action-panel.ts:90)
5. **P3 · e338** Live row reconciliation pointed to native clicks and empty rows. The replacement pins action-generation checks, left and right click mapping, async delivery and disabled empty rows. This is a source correction. Native interaction retains its separate acceptance gate. [Native Action Dispatch](/Users/taowang/projects/tockteam/src/user-raycast-menu-native.mm:335)

All **225 focused tests** and TypeScript passed in two inert test cohorts. The broader gates still include native and system behavior, live provider cleanup, macOS browser delivery, accessibility and human acceptance. [Verification Commands and Results](verification.json)
