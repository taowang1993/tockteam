# Tagged Release Evidence Gate

Two confirmed findings were corrected.

1. **High severity. Incomplete installed evidence could pass the tagged release gate.** The tagged workflow now requires all 27 catalog rows to have verified evidence. A Linux baseline cannot satisfy the rollback row. Both locally verified and hosted reports must show a recovered prior package when they claim to verify that row. The ordinary audit still checks work in progress. [Release Workflow](../../../.github/workflows/release.yml) [Evidence Audit](../../../scripts/ueli/installed-evidence.mjs)

2. **Medium severity. A large change list stopped the freshness check before it could identify stale reports.** The candidate comparison returned 1,922,127 bytes across 20,420 paths. The audit now reads the list with a larger buffer and treats additions and removals separately. The real candidate still fails freshness because its installed reports predate runtime changes. [Comparison](evidence/cli-readback.json)

All three regressions failed on the original workflow. The corrected workflow and CLI passed 18 focused tests and a targeted TypeScript check. The local pnpm command rejected all 27 missing rows. The historically complete catalog passed the content checks under its recorded contract. The first TypeScript run lacked four source inputs in the isolated fixture. The corrected run included them.

Fresh hosted reports, the real Linux rollback, actual Mac Developer ID signing, and notarization remain pending. [Verification](proof.json)
