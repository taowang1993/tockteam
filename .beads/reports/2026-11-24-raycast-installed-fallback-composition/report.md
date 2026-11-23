# Installed Search Fallback During Text Composition

On the signed Mac build `a8a7f128`, clicking **Use Search Text** during simulated text composition launched the saved fallback exactly once. The extension received the committed Unicode query with its surrounding spaces intact and its separate required argument. Leaving the argument empty launched no extension. [Callback and input observations](evidence/fallback.json)

The selected search result and its revision stayed fixed through composition and pointer-down. A positive control registered a real search call. The same observer registered zero calls before the click. Both the renderer and persisted search history kept the same single control entry. [Interaction record](proof.json)

Back to Search retired the extension child. The app quit normally, both focus checkpoints recorded zero focused windows, and the installed copy and private profile were removed. All 208 processes observed by the outer monitor stopped. The combined runner exited 1 because its two later checks expected a different search result to select itself. Neither later command opened. [Installed session](evidence/installed-run.json) · [Cleanup](evidence/cleanup.json)

This verifies the composing click in the installed renderer. Physical input and spoken VoiceOver still require a person. The earlier staged copy was unused. The fallback sequence took no screenshot.
