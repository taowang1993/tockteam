# SVG Text Strokes Across Font Changes

SVG text now keeps a uniform stroke when a Tspan changes font family, size, weight or letter spacing. Source commit **17f3403b** removes one redundant rejection; the existing computed paint comparison still rejects differing stroke widths and effects. Inherited font-relative strokes retain their computed pixel width.

There was **one confirmed product finding, fixed**.

1. **[P2] A valid mixed-font text outline was rejected whenever it had a stroke.** The strict model admitted the input, but the Host walker returned false and omitted the artwork. Removing the extra font-equality guard allows the already-validated uniform stroke to paint the complete shaped outline. Affected path: [Text Outline](/Users/taowang/projects/tockteam/src/user-raycast-menu-svg-text-outline.h:131). Public regression tests failed before the change and passed afterward.

All **9 selected tests** passed, with no skips: the two target tests include **46 supplied-data vectors and 42 fixed native bitmap cases**, followed by seven related test files. TypeScript passed. The actual production native bridge compiled for arm64 and x86_64 with a macOS 12 minimum; the module was never loaded. Independent review applied all three references and found no remaining issues. [Exact Commands and Evidence](/Users/taowang/projects/tockteam/.beads/reports/launcher-svg-uniform-text-stroke/verification.json)

The new fixed native frame and its equivalent separate-text reference each cover 280 pixels. Their maximum byte difference is 1 across 6 bytes, within the existing tolerance. The preview shows the original omitted artwork on the left and the fixed 32×32 native frame on the right, enlarged 8× on white. The preview comes from a private native fixture.

![Before and After Native Fixture](/Users/taowang/projects/tockteam/.beads/reports/launcher-svg-uniform-text-stroke/native-stroke-preview.png)

All 63 observed test actors retired, the standalone compiler's original handle/group retired, and all four runtime roots were removed. Each source run preserved 16,868 tracked files, 207 dist outputs, 5 staged files and cache-root names. The original failed results remain unchanged in the pinned evidence index. No Desktop, live provider, user clipboard or physical-input action was run.

Task **.8.14.13.6.10.21** is complete at this bounded scope. Nonuniform Tspan paint, color glyphs, other SVG text behavior, actual menu/installed and human acceptance remain open. The unchanged signed app does not yet contain this native fix; the next native build/package and Electron restart are still required. The central ledger and full-goal acceptance flags remain unchanged.
