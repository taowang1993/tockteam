# Saved-Menu Setup Preservation Review

## Result

**Confirmed findings: 0.** This review is limited to small setup-preservation policy coverage. The current saved run reports 6/6 passing (exit 0); prior frozen runs report 1/1 and 5/5 passing. I did not rerun tests or the benchmark.

## What the tests establish

The generated adapter extracts the cleanup block from the benchmark pinned at `0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9`, with the saved-state helper pinned at `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0`. The frozen manifest records the exact block and states that only its wrapper changes: the adapter returns the output and exit code instead of logging or setting `process.exitCode`. The benchmark itself is never imported or run.

The current six tests cover:

1. Removal of a fully receipted small fixture through the existing cleanup policy.
2. One recorded unlink followed by an injected cleanup exception: the test captures the exact known remainder before throwing, confirms the SUT reports failure and leaves the remainder intact, then grants harness cleanup only after an exact receipt comparison.
3. Root replacement with both the displaced tree and replacement tree separately receipted before calling the SUT with the old root identity and receipt; both trees remain intact at the assertion.
4. Partial source creation with the SUT given `fixtureSnapshot: undefined`; a separate complete harness receipt exists before the injected failure and is the only authority used to remove the fixture after preservation is checked.
5. Real public catalog `prepare` and `approve` operations followed by an injected setup interruption, with the owned installation and source files preserved.
6. The first public saved-command metadata write after approval/enable, with the resulting state and owned installation preserved.

The fixture cap is below 1 MiB. Test command files contain an explicit throw if imported or executed; open extension commands, native addons, app code, and the full benchmark are not invoked. The tests restore the `unlinkSync` mock and ESM builtin exports in `finally`; cleanup uses the saved-state helper’s bounded receipt comparison and explicit owned removal.

## Pins and saved evidence

- Current preservation test: `afaf7c7b138888ff3353388461fbc74a85a1cc0121f4f18a93c0f7c3a8b0fc36`
- Public-prefix test: `34a9a313383b7e70e1fd7a47e1cc1f2d9f4df9f344253b99d1cbb85987bc64ac`
- Cleanup-boundary test: `31ed0929f026637c6eb473bf733c9a8b57e78cf829c3665b6fe83d9624af15af`
- Emitter: `034460231acf26b4abb4645ca817091081b60338ff5dfeda5d3d5372db89edaf`
- Extracted cleanup module: `6a7b173e2c991b509da05a1ba46fdc15d2d3410e0cb974b8d01787cbe9d8a6a1`
- Frozen manifest: `375aedd4734f0f8bc94adb9ac7a8a99b51ae6e429aac89f3defa2a777ff937c2`
- Current execution receipt: `5f79986d30fcf4082238c203df42d37aae284baa6a52c36c73f6b123d7e6900c` (6/6, exit 0)
- Prior receipts: `9662fe042da65b4af3179ced801bf5d5ea45bb499d47f220c3598d725428bfa8` (1/1) and `50359b73205cbf914a44f7e164df9cc42de4130106cdb0d22e8d0c2e0fa4a18c` (5/5)
- Original benchmark cleanup: `0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9`
- Receipt helper: `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0`

## Review references applied

- **Code simplification:** the adapter is a small, test-only extraction of an existing policy; it avoids importing the large benchmark entrypoint and does not introduce a new cleanup policy.
- **Security and hardening:** cleanup authority is based on a pre-fault complete receipt, exact root identity, no-follow file reads, and strict receipt equality. The interrupted-unlink test grants only the single verified unlink delta to the harness; root replacement is fenced by identity. Unknown or incomplete state is preserved.
- **Performance optimization:** the tests are bounded to small fixtures and make no performance claim. They provide no large-fixture timing or native evidence.

## Limits

This validates retention and cleanup of small fixture receipts through the extracted existing policy. Receipt preservation is filesystem-policy evidence, not process or actor custody evidence. It does not simulate abrupt process termination, prove child-handle drainage, validate an actual large benchmark launch, load native code, or establish the 735.324 ms performance question. It is preservation-policy coverage only; the frozen manifest explicitly says the RED stage was skipped because no new cleanup behavior is claimed.
