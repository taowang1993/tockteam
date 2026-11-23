# Signed Mac Build for Detail Markdown

TockLauncher 0.1.14 for Apple Silicon includes both Markdown fixes from `bf68cb1b`. Loose lists preserve paragraph spacing, and line breaks inside inline code render as spaces in standalone Detail and List item Detail.

| Verification | Result |
| --- | --- |
| Two builds from committed source | All 208 distribution files matched. |
| Signed app | macOS passed deep, strict verification of the ad hoc signature. An independent read reproduced the bundle fingerprint. |
| Contents | All 150 packaged distribution files matched the build. The JavaScript and stylesheet matched the renderer tested in Chromium. |
| Changes since the signed `0ec1988e` build | 147 of 150 packaged files were identical. The launcher JavaScript, source map and notice inventory changed. All 194 source-map paths stayed the same. Only the embedded Markdown module changed. |
| Assets and licenses | All 66 assets and 47 license bodies matched the previous package. The inventory records the new build directory for 46 entries. |

The package check ran without opening the app. The 15-command installed comparison used the earlier signed `39ccba43` build. [Independent inspection](evidence/independent-inspection.json) · [Local package and build records](proof.json)
