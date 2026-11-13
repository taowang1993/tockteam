# .8.9.34 Offline Evidence Reconciliation

Read-only audit of the exact current acceptance criteria and the saved-query assessment. No app, helper, query, or Beads mutation was performed.

## Pins

- Issue: tockteam-qwzg.8.9.34, Verify Read-Only macOS Application Lookups.
- Current assessment script: `application-lookup-offline-assessment.noindex-V6qiYO/assess-saved.mjs`, SHA-256 `00a528eeb04dc6f8b7ae12bfe86cddb2f16c11ddf7c1e7383b9659ce85d4b063`.
- Assessment JSON: SHA-256 `b70b9af3d4a49c3fb8aaa0697a62b9ad3d76f899dd6cb2bd4b4dad2e93982bfc`.
- Assessment run receipt: SHA-256 `da068f1b8c17ac34da558f9245a4925a8ef3e28e5c9457207404e34c4c9b8272`, code 0, and source hash matches the current assessor.
- Private custody record: SHA-256 `734ee41781e46addf778831c77772207f9f3f30472b619043a2c16e0a53d8833`.
- Retained initial assessor failure: SHA-256 `269c29af8b173e4fdb72d4b902bf4a66686e07b4c0478142cca63015e6098c0c`; it records the old `LSRolesAll` regex mismatch. Diff confirms the current assessor changes only that regex to accept the SDK’s `(UInt32)` cast.

## AC Assessment

The finite fixture comparison is supported by the saved actual query and separate Launch Services oracle. Three comparisons match exactly after decoding only exact captured Boolean representations (true/false/0/1): URL suitable (10 paths), file default, and URL default. For file suitable, the saved direct result is 20 canonical paths and the oracle is 21. The sole extra path has a pinned current Info.plist that declares the `.txt` document type with role `None` and no imported types; the SDK header describes `None` as making no support claim. Excluding that single candidate for this fixture yields canonical 20/20 equality. The assessor explicitly leaves a universal role filter and metadata audit of all overlapping candidates unproven.

All four saved frontmost snapshots canonicalize to the same path; the assessment publishes no identity. The original four direct comparison statuses remain `inconclusive`; `directApiFlagsCorrected` remains false. No query replay, app opening, or application identity publication is claimed. Original query cleanup is accepted, and raw result pins and metadata/header pins match the private custody record.

## Recommendation

The exact `.8.9.34` finite fixture criterion is defensibly closable on this candidate-specific offline reconciliation: its AC asks for canonical filtered path comparison and does not require a strict direct-API Boolean flag pass or proof of a universal role filter. Preserve the 20-versus-21 raw comparison and the candidate-specific role qualification in any public report. The AC also says to publish only allowlisted evidence after retirement; keep raw paths and filesystem identities in the private custody artifact and publish only bounded counts, hashes, and qualification details before closing.

This does not close the broader `.8.9` parent or establish a universal application-handler filter, full metadata audit, direct API flag correction, app opening, installed behavior, or whole-goal completion.
