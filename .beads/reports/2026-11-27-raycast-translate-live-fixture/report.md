# Translate Live Test Fixture

The interactive Google Translate test expected Chinese while using the default English target. With the reviewed c709d381 worker and a simulated provider, the original case sent English requests and failed its Chinese-output assertion. TAP reported the assertion’s file and line, which the readback matched to the test source. [Original run](evidence/original.tap)

The test now sets Simplified Chinese explicitly and disables automatic input because it sends a fixed query. With the same simulated provider it passed the forward and reverse translation, Copy and browser refusal, detail toggle, and owner revocation checks. Both test process groups retired and both scratch directories were removed. [Corrected run](evidence/corrected.tap)

The corrected manager file passed all six default cases and still skipped both provider opt-ins. Live Google verification remains open. The signed production evidence and its 7,654 passes, 11 skips and three held files remain the release baseline. [Default suite](evidence/default-manager.tap) · [Proof](proof.json)
