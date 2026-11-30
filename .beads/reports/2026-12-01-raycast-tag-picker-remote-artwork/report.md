# Signed Tag Picker Remote Artwork

The signed ca191eed worker requested three images from a private loopback server. It received a light PNG, an SVG fallback, and a deliberate 404 after the dark primary’s loading state. Each image URL was requested once. The resulting view packets supplied decoded image data to the renderer. [Verification](proof.json)

Headless Chromium replayed those packets with the exact signed renderer and CSS. The picker stayed open, the query kept focus, and the selected tag remained in place. The selected tag and its row first showed the blue circle, then the loading state, then the pink fallback. Returning to light restored both original crops byte for byte. The accessible names also matched. Both captures were reviewed at 3024 × 1898 pixels. [Light](images/light.png) · [Dark Fallback](images/fallback.png)

The first attempt counted a decorative loading ellipsis as part of the label. The corrected check verified the accessible names and passed. In both attempts, all seven observed process identities retired and cleanup removed the private extension, Chromium profile and scratch directory.

Clauses 110 and 111 now include this browser check. The test supplies the appearance tokens directly. Live native presentation, physical input and spoken VoiceOver remain open.
