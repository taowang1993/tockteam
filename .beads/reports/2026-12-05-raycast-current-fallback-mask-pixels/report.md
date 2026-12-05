# Signed Renderer Fallback Artwork

The signed d7d9d15f renderer painted the expected fallback tint and circle mask at seven image positions. The check sampled each position in dark, light and dark again. Chromium reported two failed dark decodes per position, and the light primary painted between those visits. Removing the mask in the fixture exposed the expected tint in all seven previously clipped corners. The original dark pixels and focus returned. [Pixel Samples](evidence/pixels.json)

The positions cover List, Grid, an Action, both Detail metadata presentations, and the Form Dropdown and Tag Picker. A controlled launcher bridge supplied the same projected image to all seven. The browser loaded the signed HTML, CSS and JavaScript and used a private profile with the normal home directory. The eight observed processes retired and both temporary directories were removed. [Browser Results](evidence/chromium.tap) · [Process Receipt](evidence/processes.json)

Live Mac appearance, installed handoff, and VoiceOver acceptance for these surfaces remain open.
