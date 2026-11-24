# Recovery of the Two Original Trash Files

The current and legacy Trash actions each moved their test file in the signed Mac app and acknowledged the move. At 9:00 p.m. Shanghai time on November 24, both files were returned in the background to their original folder. Their original file identities, sizes and SHA-256 contents matched. The third test file was already there and also matched. [File checks](evidence/verified-originals.json) · [Original actions](evidence/native-actions.json)

The first attempt asked macOS for read access to the Trash directory. macOS refused before either file moved. The successful attempt used lookup-only access to the two known names. Seven controls passed, including a check that an existing destination stays intact. [Recovery record](evidence/return.json) · [Permission results](evidence/permissions.json) · [Controls](evidence/controls.json)

Finder’s **Put Back** command remains unverified. The original app session timed out waiting for Finder and its supervisor stopped it. The separate three-file command has passed its preparation checks. [Three-file check](evidence/batch-preflight.json)
