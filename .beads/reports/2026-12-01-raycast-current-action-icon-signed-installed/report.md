# Signed Action Icon and Installed Command Checks

Two builds of c6c4b2d3 matched across 208 outputs, and the TypeScript check passed. macOS accepted the private ad hoc signature. Readback compared all 3,896 files in the archive. The launcher script and its source map are the only changed members. The 51 previously checked notice files match by byte equality. [Build](evidence/reproducible-build.json) · [Signed Package](evidence/signed-package.json)

The exact signed renderer and bundled extension worker passed the light and dark Action Panel checks. The destructive symbol matches its warning label, explicit tints take precedence, ordinary icons use the primary label color, and the raster image keeps its original colors. Search Actions retained focus through both appearances. The browser used a private Detail command and made no action calls. The emulated viewport was 1512 × 949 CSS pixels at 2×. [Dark](evidence/action-icons-dark.png) · [Light](evidence/action-icons-light.png) · [Renderer Results](evidence/signed-renderer.json)

All 15 installed scenarios passed in four isolated copies. Five app sessions quit normally and all 838 observed processes retired. The four private profiles and the detached test app were removed. Default link handlers matched throughout. Color Picker used a test color in its menu-bar check. The Visual Studio Code fixture retained its known application lookup warning. Six installed captures matched the earlier files. The changed Kaomoji capture still shows the expected clipboard refusal. [Installed Results](evidence/installed-checks-and-cleanup.json) · [Profile Cleanup](evidence/profile-cleanup.json)

The first browser run timed out. The second exposed an invalid JavaScript fixture. The passing fixture was syntax-checked before launch. Two checks of the detached package incorrectly inferred a signature resource change from its identity. The final check verified the same signed copy and confirmed the expected signature resource bytes.

The full source suite was last completed at 8d526576. Normal distribution signing, live integrations, and hands-on acceptance remain open.
