# Artwork Recovery Across Appearance Changes

Source d7d9d15f keeps the existing artwork frame after an image fails to decode. Switching to a usable appearance reloads that frame. Grid tiles and accessories, List rows and accessories, filter choices, Empty View icons, and form tag choices use this recovery. The List placeholders retain their accessible names, and Grid retains its visible error label.

A successful decode clears the corresponding warning. A separate collection image error remains visible until that image recovers. A picker redraw retires errors with the replaced choices. An action message with the same wording retains its own status.

All 126 focused tests and the TypeScript check passed. Chromium observed real decode failures and successful alternate artwork at nine positions in five views. It verified the fallback labels, matching screenshot pixels, retained focus and no extension patch or selection change. The private browser profile was removed and its process group retired. [Command Results](command-outcomes.json) · [Browser Proof](evidence/artwork-browser-proof.json)

The browser fixture used JavaScript rebuilt at this source and HTML and CSS from the earlier 6e3f2cbf package. Chromium repeated the known HTML directive warning on each fixture page. The full release suite, Mac packaging, live accessibility and physical acceptance at this revision are open.

[Dark Appearance With Failed Artwork](evidence/grid-artwork-dark-unavailable.png) · [Light Appearance With Recovered Artwork](evidence/grid-artwork-light-recovered.png)
