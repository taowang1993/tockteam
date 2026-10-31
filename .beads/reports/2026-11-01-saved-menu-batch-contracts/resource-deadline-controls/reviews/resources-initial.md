# Saved Menu Snapshot Resource Boundary Review

## Result

**Confirmed findings: 1.** This review covers only the injected resource snapshot helper and its small fake-reader checks. It does not review the experiment driver, deadline placement, or launch architecture.

## Finding

1. **[P2] A rejected Promise from an accidentally asynchronous reader is left unhandled.** In `work/saved-menu-snapshot-resources.mjs:26-30`, `readResources()` is invoked synchronously and the returned value is rejected as a non-plain record if it is a Promise. The helper records and throws its own latched `SNAPSHOT_RESOURCE_REFUSED`, but it never observes a rejection on the returned Promise. A reader accidentally declared `async` that throws therefore causes both the intended synchronous refusal and a separate unhandled Promise rejection, which can surface as an unhandled-rejection process failure under the staged Node runtime. The current Promise-result test uses a fulfilled Promise, so it does not cover this branch. A future correction should safely observe rejection for actual Promise results while retaining the synchronous refusal and no-retry behavior. **Status:** source finding; no reproduction was run and no fix is present in the reviewed bytes.

## Reviewed files and receipts

- Resource helper `work/saved-menu-snapshot-resources.mjs`: SHA-256 `3d7972d8a5d6e104ae74cedbd97be60fe884dd8b7070228d642f24f15aa92e78`.
- Scalar checkpoint encoder used for evidence interoperability `work/saved-menu-snapshot-progress.mjs`: SHA-256 `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`.
- Main reader-refusal test: `saved-menu-snapshot-resources.test.mjs`, SHA-256 `a5b22b372f4dfbb7dbabaf99711ceb6ec8b9baefecfd97d8aa07d01427a8c7a0`.
- Boundary tests: `saved-menu-snapshot-resources-boundaries.test.mjs`, SHA-256 `ce6f2a03c7cad908bf9f502af4560fd2be1c3d1d9d4a8abbec301cf20ff0ccdb`.
- Progress interop test: frozen copy `saved-menu-snapshot-resource-evidence.test.mjs`, SHA-256 `5ae3cec1dc01ec99f3f379f8468f5b6a589288acf98767dd05ed459311862cf1`.
- Frozen execution: `work/saved-menu-resources-coverage-01.noindex/exec-result.json`, chunk `fd85f6`, exit 0, 8/8 passed, no skips or cancellations. Its frozen manifest explicitly says the test uses fake resources and does not establish host availability, deadlines, driver behavior, or actor custody.

## Source assessment and remaining coverage

The helper has no OS reads and no import-time resource query. It requires a synchronous injected first-party reader and validates a plain, non-proxy own-data record with exactly ten numeric fields. It preserves immutable snapshots, records and latches the first refusal, refuses further reads, and bounds history at 2,048 records. It keeps the original finite numeric readings for floor evaluation and converts finite out-of-safe-integer magnitudes to text only in evidence records so they remain encodable by the scalar checkpoint encoder.

The tests cover exact threshold boundaries for 4 GiB available, 512 MiB free, 8 GiB total, 4 GiB for a known nonzero memory constraint, 2 GiB maximum RSS, and 12 GiB disk free. Zero constrained-memory remains explicitly unknown rather than passing as a known reservation. They also cover malformed records, zero getter/proxy/toJSON invocation, thrown readers, fulfilled Promise results, invalid stages, no retry after refusal, the history cap, and progress encoding of an invalid large finite value. Preserved RED/GREEN receipts are `5d5e1d`→`67d24d` for refusal latching and `267938`→`23691f` for scalar evidence encoding. The final suite records only fake numeric ports; no actual host-resource reading was performed.

Unverified gates remain separate from the source finding: no production resource collector or API-to-field mapping is present; no stage placement or deadline/read-frequency policy is reviewed; no integration proves one boundary instance is retained across the experiment; and there is no host resource, disk, fixture, actor, native, driver, or timing evidence. The helper’s constants match the planned floors but do not establish that any real host measurement is comparable, reserved, or sufficient. Those driver and launch decisions remain outside this review.

## Review references applied

- **Code simplification:** the helper keeps the injected read port, validation, and retained history in one narrow boundary; the existing pure encoder remains separate. No broad restructuring is warranted here.
- **Security and hardening:** resource inputs are treated as untrusted record data, validated before use, getter/proxy-free, bounded, copied, and frozen. The rejected-Promise finding is limited to asynchronous failure handling of the trusted reader port; this helper is not an authorization or actual-host-resource boundary.
- **Performance optimization:** no performance improvement is claimed. The helper is synchronous and retains up to 2,048 small records; no timing or actual resource-availability measurement was run.

I inspected source and preserved receipts only. I did not run tests, import the helper, query OS resources or processes, allocate fixtures, or load native/application code.
