# Saved Menu Comparison Core Publication Review

## Result

**Current findings: 0.** The published archive matches the reviewed finite scope and saved execution receipts. This is an evidence-publication review only; it does not re-run tests or establish product, performance, native, GUI, or full-goal acceptance.

## Archive and Receipt Consistency

The archive contains 69 files: 67 evidence artifacts, `checks.json`, and `SHA256SUMS`. `checks.json` records 425,159 artifact bytes, matching the archived execution receipt. The checksum file has 68 entries because it covers the artifacts and `checks.json`, not itself. The saved external checksum result reports all 68 entries `OK`, with exit 0. I did not replay that command.

The archived `report.md`, inventory, dispatch review, and archiver match their pinned source bytes. Their hashes are respectively `44439ff4b374e55264d06860aa8d6a2a51b5529e0c03c79927c56ed4273fa958`, `24b12ff4bb5b4a501fc67a3a8240c46e5d528f62ed1676a9b18036fb6a290e40`, `9639d0b038bf43dfdc5c6c99235f9db69b28443ebef739bf706724f8d63cb098`, and `dfaa5da9b2581143be5c74ff979fa294c3dd1c9b5e1a8510675f93a9c8382ab0`. The archived checks also match the execution receipt's checks SHA-256 `f2ab1abb3d943bf6b6373ee8bd74400ecd0298d052f0b98d3bc17086ec4f55d2` and sums SHA-256 `c7c2b10b4c1403a588fbd07eea957c24c9fcd91c96125d3bdc832f88ca7ec864`.

The saved archive result is `87ffe3`, exit 0, with 67 artifacts and 69 files. The saved checksum result is `3d09c3`, exit 0. The repository preflight `d60894`, exit 0, records clean HEAD `860ef1a7f1e23a32bfff3588f5db045ce1455e85`, product commit `e78fb59dd37f3c8fab007af59a57cff6dcfd633f` as an ancestor, and ledger SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. This matches the report's historical source references and the checks' explicit external-authentication requirement.

The checks preserve 11 test receipts and four external preflight receipts. Their counts agree with the report's separate totals: 15 pure assessment tests, five pure dispatch characterization tests, and one public-API integration test covering nine tiny restores. The order RED and the truncated generation-ID harness failure remain separately classified. The latter is not promoted to a producer RED. The Node-only backend stub, no-addon/no-timing status, open 735.324 ms pause, and false launch/full-goal flags are stated consistently.

## Findings and Limits

There are **0 current archive or product findings**. The five fixed pre-publication archive-tooling findings are documented in the earlier review and addendum; the separate fixed P3 test-harness finding is not a product finding. This publication adds no new behavioral or product finding.

The archived checks and saved external receipts support byte integrity and the stated historical references. Execution-origin authentication remains external. No producer, benchmark, test, process, resource, or native work was run for this publication review. Performance, native, GUI, installation, and full-goal acceptance remain explicitly unclaimed.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Pins Reviewed

| Artifact | SHA-256 |
| --- | --- |
| Saved archiver execution result | `acde23e9149bcb677c675350c76e450db67443f9b98125039cff0b6109797070` |
| Saved external checksum result | `3748b099d99dcdec205cfd9584c08b8ed861647db97720129088682b16d553bd` |
| Saved repository preflight result | `24f29e2d8d7c8340b8be74231c6326f245556507d287b0381bb83b99c6eba81f` |
| Published `checks.json` | `f2ab1abb3d943bf6b6373ee8bd74400ecd0298d052f0b98d3bc17086ec4f55d2` |
| Published `SHA256SUMS` | `c7c2b10b4c1403a588fbd07eea957c24c9fcd91c96125d3bdc832f88ca7ec864` |
