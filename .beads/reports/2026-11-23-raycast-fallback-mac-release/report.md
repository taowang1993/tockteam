# Signed Mac Build for Search Fallbacks

The Apple Silicon build of TockLauncher 0.1.14 includes the fix for clicking a fallback while text is being composed. The launcher JavaScript inside the signed app is byte-identical to the renderer that delivered the committed query and separate argument to the test extension.

| Check | Observed result |
| --- | --- |
| Reproducible build | Two normal builds from commit `8740c9b9` produced 208 identical files. |
| Packaged contents | All 150 distribution files matched the accepted build. The earlier signed app and this app share 147 byte-identical members and the same unpacking decisions. |
| Source map | Only the launcher source changed in the embedded sources since `bf68cb1b`. |
| Licenses and assets | All 66 launcher assets and 47 license bodies matched. The inventory recorded the new build path for 46 entries. |
| macOS signature | Deep, strict verification of the ad hoc signature passed. |

This was a private package check. Installed interaction and physical input are tracked separately. [Signature and archive inspection](evidence/independent-readback.json) · [Build and package evidence](proof.json)
