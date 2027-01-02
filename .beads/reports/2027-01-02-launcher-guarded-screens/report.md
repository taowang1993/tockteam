# TockLauncher Native Screenshot Verification

January 2, 2027 · `tockteam-469u` · Signed Desktop `3ecbaddb` · Settings test `e0638c61`

**1 new confirmed finding, fixed and verified.** This completes the native verification pending in the [earlier audit](../2027-01-02-launcher-visual-tools/report.md). The [record](proof.json) identifies the build, images, display checks and teardown. All sample screens ran on the extended display. The user’s own keyboard and mouse were left alone.

1. **Low — The Settings test expected a closed panel to scroll.** The [Settings check](../../../scripts/raycast-extension-settings-proof-scene.mjs) stopped before capturing Google Translate. At the reference height, 895 pixels of space fit the closed form. Opening **Advanced** increased the content height to 969 pixels. Blindly toggling it again could also close it before capture. The test now explicitly sets both states, verifies scrolling with the panel open and checks that the layout stays aligned. It leaves the panel open for the saved settings image. The guarded run passed using the correction in a disposable copy of `3ecbaddb`. The Mac locked before a repeat launch after commit. All 208 build outputs, both Settings scripts and the guard inputs in that fresh build matched the successful run byte for byte. All 70 focused checks and the strict screenshot type check passed. The app code was unchanged.

## Desktop

Three disposable installations used the same ad hoc signed Mac build. The package passed deep signature verification. The archive matched the earlier signed build, all 150 packaged files matched the inventory and all 208 outputs matched the reviewed staging build. Each installation stopped and was removed before the next one. No test window received operating system focus.

- **Actions** passed 23 states, including [project commands](captures/project-actions.png), [their light appearance](captures/project-actions-light.png) and [filtering](captures/filtered.png). Copy stayed with selected search text. Language updates kept the filter, focus and chosen command intact. The generic grid fixture intentionally uses a one-pixel image. The [color example](captures/colors.png) supplies real swatches.
- **Kaomoji Search** passed nine captures. [The menu](captures/action-panel-dark.png) outlines **Paste in Active App**. The launcher showed 64 initial entries, found a [result beyond that set](captures/search-outside-initial-dark.png), displayed an empty result and switched between list and grid. Copy and Paste were deliberately disabled for this check. The warning on the [light grid](captures/grid-light.png) is expected. Neither command changed saved state.
- **Can I Use** passed four captures, including [browser details in dark mode](captures/detail-dark.png), [the light appearance](captures/detail-light.png) and [an empty match](captures/empty-light.png). The check rejected an unsupported target, opened details for 14 browsers and saved **Brief Mode** in the disposable profile.

## Extension Settings

The [Google Translate settings screen](captures/translate-dark.png) used a separate guarded Electron fixture with matching launcher code, CSS and preload. It checked 26 pages, 3 named skins and 8 appearance cases. The fixture shut down with no remaining processes. These checks did not use a live service or change a real preference.

## Scope

The review covered 45 Actions images in 23 states, nine Kaomoji images, four Can I Use images and one Settings image. The links show a selection. Comparison images use 1512 × 949 CSS pixels at 2×. Full-size window captures and the other comparison images are identified by digest. All three signed installation checks used the original scripts. The Settings fixture ran separately with the test correction described above. The screenshot shows the top of the form. The test separately verified the saved status lower down.

The version, package, coverage and UI checks passed. Final release verification remains open under `tockteam-qwzg.7`. The newer launcher still needs GitHub CI and refreshed installation checks on macOS, Windows and Linux. Release approval remains separate.
