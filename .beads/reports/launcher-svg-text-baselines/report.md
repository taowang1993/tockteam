# SVG Text Baselines

Source `ded1ec5d43d77ec6d8d95e7b4b348ebc2b68fe00` renders the admitted baseline modes through the existing text layout. Auto, no-change, and reset-size follow the enclosing baseline, alphabetic at the root. Middle and text edges use actual CTRun font metrics; central, ideographic, hanging, and mathematical use public CoreText baseline classes. CTLine shaping, glyph ownership, whole-text bounds, paints, effects, and shared limits remain intact.

Legacy use-script follows the observed modern alphabetic behavior. Four fixed Han, Devanagari, Tibetan, and Greek samples matched alphabetic exactly at both root and child levels; ideographic and hanging controls differed. This is a bounded compatibility observation. SVG 2 removes the legacy value; we do not claim SVG 1.1 predominant-script selection. [SVG 2 Text](https://www.w3.org/TR/SVG2/text.html#DominantBaselineProperty), [CSS Inline Layout](https://www.w3.org/TR/css-inline-3/#dominant-baseline).

A genuine native RED preceded production edits. Final verification passed 16 distinct checks with 0 skips: two renderer tests contain 88 synthetic cases and 124 native cases (113 SVG and 11 direct CoreText/CGPath references), plus 13 related checks and one output unit. Full TypeScript and universal arm64/x86_64 macOS 12 bridge compilation passed; the bridge was never loaded. Root and independent review applied all three references and found 0 remaining findings.

Checks preserved 16,892 tracked files, 207 outputs, five selected staged files, and cache names. All source, compiler, and browser actors retired; runtime roots were removed. The hidden first-party Chromium run returned 84 frames and 83 comparisons with no denied requests or SecurityAgent. This does not establish OS-wide network confinement.

The CoreText experiment compiled and ran successfully, but its original wrapper exited 1 at cleanup on empty Clang temporary directories. Supplemental guarded retirement succeeded without replay; the original failure remains intact. An expanded data run failed two fixture expectations, corrected without production changes; it is not behavioral RED.

![Native Baseline Preview](native-baseline-preview.png)

Two actual 32px native frames enlarged 8x: middle alignment left; Latin middle parent and Han use-script child right. These are fixture pixels, not Desktop screenshots. Only .10.27 closes at this bounded scope. Color glyphs, bidi, soft hyphen, remaining text limits, the product rebuild, and native, installed, provider, physical, VoiceOver, human, and full-goal gates remain open. Signed aae and the central 37 groups, 131 clauses, exactly 3 exclusions, and 6 controls are unchanged.
