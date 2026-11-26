# Signed Command-Link Preflight

The cold and warm macOS command-link checks are prepared against signed build c709d381. The cold copy is staged in a private directory with its test profile. The warm runner will create its own copy. The paired preflight verified the signed product, the two input sets, and both default handler records. [Evidence](proof.json)

The previous warm runner rejected the correct result from its paired cold copy because it expected an older receipt digest. The new warm runner shares one receipt binding between preflight and delivery. It verifies the result path, prepared receipt path and digest, signed product, acceptance marker status, and cleanup. All eight receipt cases passed.

The offline signed worker received the fixture’s exact argument and fallback text, preserved the installed primary command, and retired. The paired runner rejected a missing approval and the earlier configuration. Both Mac apps stayed closed.

Live cold and warm macOS delivery and their handler comparison remain open. The earlier approval expired before either app launched. Identical bundle identities previously caused a temporary handler change in a separate test, so the live pair still checks handler identity between launches and after cleanup.
