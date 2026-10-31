# Extension Icon Storage Foundation

The main-owned appearance foundation stores an SF Symbol name and one of 18
independently chosen pinned sRGB colors per installed extension namespace.
Choices are inert metadata, bounded to 128 unique installation records. This
supports all current installation slots plus retained imported choices without
mixing authors that share a manifest name. Original appearance is represented
by no saved entry; reset removes only that entry. Unknown syntactically valid
symbol names survive backup/import so a different OS version does not destroy
the preference. Actual catalog availability belongs to the rendering boundary.

`searchEngine.extensionAppearances` is an internal typed setting. The unchanged
100-row catalog now has six internal settings, for 106 runtime keys. The generic
renderer setter cannot write this key, and the key does not request a provider
rescan. The stored choice and finite selected-installation update use exact
own-data immutable snapshots, with bounded selectors, names and color IDs.

The store compares the complete ordered prior preference snapshot inside the
shared settings queue. It validates the owner's cancellation/currentness,
optionally awaits asset preparation, then rechecks both ownership and the full
snapshot before writing only this key. Reset skips preparation. Failed writes
and lost confirmation still synchronize the actual stored value. A full roster
can update or reset an existing choice and admit a new installation after a slot
is freed; it cannot append past the cap.

Selected disabled extensions expose original/current appearance metadata and
can save/reset without enablement, command closes or code imports. The controller
revalidates the selected installation and digest before, during and after queued
work. Invalid metadata produces a fixed error while keeping ordinary extension
state available. Explicit uninstall now retires the exact appearance entry with
nickname, favorite and exclusion references. Failed uninstall restores each
still-owned field while preserving newer values. Without that coordinator, an
appearance-aware controller refuses uninstall rather than leaving the entry.

Total confirmed findings during implementation: **2**, fixed.

1. **P2 — The new controller initially passed extra fields to the exact selection
   validator.** Path: `src/user-raycast-install-selection.ts`. The first save
   reached `Invalid installation selection` because it passed the appearance
   request to `target()`. It now passes exactly `{id, digest}`. The unchanged
   private disabled-extension set/reset test passes, with no execution or close.
2. **P3 — The new cold-reopen test did not close its second repository handle.**
   Path: `tests/launcher-extension-appearance-store.test.ts`. Parent review found
   that the fixture hook retained the first repository. The reopened handle now
   closes in `finally` before fixture removal. The focused suite passes.

Public initial REDs proved that the setting rejected valid appearance data and
an installed extension omitted original appearance metadata (`undefined` instead
of `null`). Both passed after integration. Further private tests cover request
mutation, getters/hostile traps, dense/duplicate/oversize records, prior-value and
full-roster conflicts, owner retirement, cancellation, deferred preparation,
storage failures, cold reopen, queued selection changes, unavailable metadata
and exact uninstall/recovery. No command-import marker was created.

Parent final combined verification passed **345/345**, with no failures, skips or
cancellations. Fresh TypeScript and source whitespace checks exited 0. Exact
raw output is `2026-10-30-raycast-extension-appearance-storage.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-alias*.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/user-raycast-command-settings-diagnostics.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-command-visibility*.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/user-raycast-command-visibility*.test.ts tests/launcher-user-raycast-extension-visibility-renderer.test.ts tests/user-raycast-extension-visibility*.test.ts tests/launcher-installed-command-visibility*.test.ts tests/launcher-user-raycast-launcher-visibility-renderer.test.ts tests/user-raycast-launcher-visibility*.test.ts tests/launcher-command-fallback*.test.ts tests/launcher-user-raycast-saved-text-actions-renderer.test.ts tests/user-raycast-saved-text-actions*.test.ts tests/launcher-extension-appearance*.test.ts tests/user-raycast-extension-appearance*.test.ts tests/user-raycast-control-display.test.ts tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-*.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-fallback-*.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining
findings and freshly passed 24 focused tests. Reviewed store SHA-256:
`44156eb3c1dd11ec94e4b57ccad7b98c9d2b7c990d432bc43afe456b026adf3a`.
Reviewed controller SHA-256:
`adebed7eec35b60050d9489e5ac948a5896fb868b1fa5fb0ebbaf7fb15759510`.
Reviewed retirement SHA-256:
`48c793f73c9c4df78db5edc6b7d3309dd72b431d547033059d7f7797ad866fb8`.

This is finite source foundation `tockteam-qwzg.10.3.1`. It does not render icons
or add the picker. Optional Mac catalog/native rendering, original-artwork and
override inheritance, and the owned editor remain separate work under `.10.3`.
There is no new product build, native load, GUI, screenshot or installed check;
the required extended-display tool remains unavailable. The last CPU build
still covers only nickname source `d229959e`. No Tinycast source/artwork, new
third-party dependency, user profile, package, stage refresh, worktree or push
was used. The 735.324 ms restoration pause and whole 37-group / 131-clause /
three-exclusion goal, including guarded Desktop/native/provider/fidelity/
installed/release/human acceptance, remain incomplete.
