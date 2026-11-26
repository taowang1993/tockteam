# Signed Mac Menu Preflight

The separate Mac menu session is staged on signed build c709d381 for OpenDisplay — iPad. The test copy remains unopened. [Evidence](proof.json)

The prior menu setup still expected the 0a3fbf12 archive. A regression reproduced the refusal against the signed 78aa9a81 archive. The updated setup binds the c709d381 archive and native add-on. Three checks passed. The native add-on and both SDK files match the previous signed release.

The file check verified 59 pinned inputs. The runner rejected the prior configuration, an incorrect installation digest, and a live request without approval. Popup capture stayed off and required its own approval. The synthetic popup selector passed.

The copy, binding, and file checks retired 10, 1, and 6 observed processes respectively. Their temporary directories were removed.

The six previously accepted interactions are preserved. Native placement, tracking, physical shortcuts, spoken VoiceOver, popup appearance, and normal quit still need live evidence.
