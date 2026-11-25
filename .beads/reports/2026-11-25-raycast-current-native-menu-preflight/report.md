# Native Mac Menu Check Preparation

The iPad menu runner now uses signed TockLauncher 78aa9a81. Its native menu add-on and SDK match the preceding signed build byte for byte. The private copy passed signature and package checks and is staged unopened. Both preparation processes exited with their temporary process directories removed.

The runner rejected the prior configuration digest, a mismatched installation digest, and an attempt to enter live mode without approval. The synthetic popup selector passed, and its runtime stayed inactive without separate capture approval. [Evidence](proof.json)

The live runner is limited to OpenDisplay — iPad. Menu placement, open and close tracking, physical shortcuts, spoken VoiceOver, popup appearance, and normal exit remain pending. The six earlier menu interactions stay recorded.
