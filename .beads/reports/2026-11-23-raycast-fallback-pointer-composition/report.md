# Clicking a Fallback During Text Composition

1. **P2 · The pressed command could disappear before launch.** In the signed bf68cb1b launcher, clicking **Use Search Text** while the input method held the marked text `ni` moved focus to the button. Ending composition sent the draft to search. The results refreshed and removed the button before it received the click. With the same result and no composition, the click launched the extension once. [Original event trace](evidence/signed-baseline.json)

The first correction held focus through the pointer press. The click reached the extension once with the intended input. When launch then moved focus away from Search, the draft still reached the provider. The final correction restores the committed value after input validation and before focus changes. [Intermediate trace](evidence/focus-only.json)

In the corrected renderer, both pointer cases activated the originally displayed action once. The extension read `  Search 李  ` with its whitespace intact and `Separate Argument` as a separate value. The provider received only empty or committed text, history stayed empty, and the two extension workers stopped. [Corrected trace](evidence/corrected.json)

The focused suite passed 24 tests. The wider run passed 83 tests, including the focused cases. TypeScript checked 1,636 project files with zero diagnostics. An earlier run omitted a sidebar dependency from the private copy. The wider result includes that dependency. [Source and test evidence](proof.json)

The browser ran offscreen with a controlled provider and the signed SDK. This check covers the primary footer action. Physical input methods, spoken VoiceOver, Actions menu interaction and installed Mac verification of this source are outside the observed cases.
