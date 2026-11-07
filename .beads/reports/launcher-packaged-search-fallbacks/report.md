# Signed Desktop Launcher Search Fallbacks

The signed Electron 42.3.0 app from product revision `9c38d063` passed the guarded search fallback scenario. The test added two choices through **Add to Fallbacks**, moved the second choice up, and verified the persisted selector order. **Use Search Text With** appeared below ordinary results. The stored records contained only installation and command IDs. Unrelated favorites and exclusions kept their original values.

The view child accepted the exact search text with Unicode and leading and trailing spaces, plus a separate required argument. The view search displayed that value and acknowledged one seed callback. The peer remained selected in Settings. History was enabled and retained an ordinary control entry. The fallback search text and argument were absent from the persisted Launcher settings and search index, including their available backups.

After disabling the peer, the Launcher displayed it as unavailable with **Remove From Fallbacks**. Turning off **Show Installed Extension Commands** hid both the available and unavailable fallback rows from search while **Saved Text Actions** retained both. The test removed the hidden view choice in Settings, confirmed focus moved to the remaining row, restored visibility, and removed the unavailable choice in the Launcher. The final persisted list was empty.

## Verification

- The first strict run completed ordering, view prefill, and the unavailable row. It then timed out because the calculator query used as a control returned no result in that private profile. The failure and its cleanup are preserved. The retry used exact TockTutor and TockCoder result IDs from the built-in index as positive controls. Both were queried without opening either destination.
- The retry exited 0 for both Electron and the worker. The app process journal recorded one owned extension child and its retirement. The supervisor's separate census had no matching sample for that child. The app and supervisor verified cleanup, and the package and protected files matched their pins. The app log recorded the handled `Desktop IPC sender is unavailable` diagnostic. Renderer errors and failed requests were empty.
- All four dark captures were visually inspected and checked at 1512 × 949 CSS pixels with 2× device scale, yielding 3024 × 1898 PNGs. The checks included the signed Launcher route, fixture content, and absent renderer Node integration.
- The exclusive-scene guard failed before the harness change and passed after it. Final verification passed 7 packaged proof checks, 17 focused source checks, and TypeScript. Independent review applied the simplification, security, and performance references.

Packaged no-view fallback invocation, native and installed behavior, human acceptance, and the full compatibility audit remain open. [Order](captures/packaged-search-fallback-order.png) · [Prefill](captures/packaged-search-fallback-prefill.png) · [Unavailable Choice](captures/packaged-search-fallback-unavailable.png) · [Saved Text Actions](captures/packaged-search-fallback-saved-actions.png)
