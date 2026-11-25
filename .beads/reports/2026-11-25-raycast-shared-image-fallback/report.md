# Shared Image Fallback Across Launcher Views

Four first-party extension commands used the signed 78aa9a81 SDK, child runtime and bundled Node. The same ImageLike value kept its circular mask as it moved from a blue-tinted PNG in light mode to the red-tinted Checkmark fallback in dark mode and back to the PNG. List and Grid items, an Action, Detail Label and Tag artwork, and Form Dropdown and Tag Picker choices all passed. The projected and rendered dark image matched the exact Checkmark SVG in the signed source. [Evidence](proof.json)

The renderer ran in JSDOM with a simulated host bridge. All four extension children retired on their original handles, and the fixture was removed. Theme repaint sent no requests. The initial Form focus request remained inside the test bridge. The first two harness runs found the Grid’s existing image label and the Form’s initial focus request. Their records are retained.

The evidence extends Tinycast clauses 110 and 111. Platform pixels, native rendering, and live accessibility remain unverified.
