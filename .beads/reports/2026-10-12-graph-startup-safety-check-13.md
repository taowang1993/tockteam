# Corrected Startup Safety Check .13

## Result

**Graph is not complete. The approved new check ran once through the existing helper and failed before logging readiness or helper preparation. TockTeam stayed closed.**

The log utility again exited with code `64`, no signal, after approximately 7 ms. The failure was `diagnostic reader must remain live before readiness marker`. No readiness marker utility started, no prepared job ID exists, and no prepare, run, stop, or status request was sent. The original `.10` env/dyld startup abort was not reproduced or diagnosed.

The specific invocation is **spent and stopped**. The `.13` broker prepare allowance is unused because there were zero prepare sends; this is not permission to repeat the invocation, reset a clock, substitute an owner, borrow a capability, or bypass readiness. No further native action or retry followed the result.

## Exact Execution and Limits

The existing `01a12b4d` chat ran the hash-bound command once with `guarded_bash(timeout125)`. Invoker SHA-256: `94d094e743b5795689e9d7c3644735ba3fff6b84455d2d9de85e363603c48bc4`; shell: `f2995c35e6953cd752a2b89759f7d86cb4d87ffcf3615987ff02414425418606`. The exact command is retained at:

```text
/private/tmp/graph-startup-diagnostic-corrected.noindex-Rebbuk/approved-native-command.sh
```

Observed route: reader `59944` → shell `59940` → original owner `38277`, parent `1212`, group `38277`. Source/capability/route admission passed its fixed predicates. This does not attest the owner's kernel executable/version, ABI, dependency closure, or birth continuity.

Only `/usr/bin/log` PID `59946` was recorded as a diagnostic child. Its ChildProcess exit and stream close were observed; it received no signals. Two fixed census sends occurred. The final census contains no recorded PID `59946`, intended detached group `59946`, or known recursive family. `cleanupUnresolved:false` and `unsafeOwnership:false` are scoped to those recorded predicates, not complete OS isolation or unobserved descendant closure.

The utility exited before the planned live association census. Its parent/group were spawn intent only, not independently verified while live; kernel births remain unattested. No logger was started. The policy-shaped `markerOnlyMetadataWasEmitted:true` field is not evidence that a marker ran; child records and explicit gaps establish that none did.

Original clock: raw flush `248.947584` ms, runtime-observed final-record flush `252.868709` ms, return `252.898` ms. No reset or extension occurred. The separate outside tool footer is exit `1`, not a native driver or target exit status.

## Confirmed Source Findings

**Total confirmed findings: 6, all corrected and source-tested in the new private copy. Zero confirmed original runtime code/policy causes.** These source corrections are not successful native-startup or Graph proof. Previous sources remain frozen.

1. **P2 — Private temporary aliases survived redaction.** Impact: owned loader/crash reason text could retain `/tmp`, `/var/tmp`, and macOS `var/folders` paths. Affected path: `/private/tmp/graph-startup-diagnostic-corrected.noindex-Rebbuk/diagnostic-filter.cjs`. **Fix/verification:** expanded private-path redaction; negative retention tests failed before the correction and passed afterward. No native sensitive-message retention was observed.

2. **P2 — Invalid UTF-8 could become complete evidence.** Impact: byte replacement during string decoding could hide corruption. Affected path: the same `diagnostic-filter.cjs`. **Fix/verification:** exact byte round-trip validation before JSON/banner acceptance; malformed and truncated UTF-8 regressions passed after selected failures.

3. **P2 — Deferred trailing banner bytes could imply complete coverage.** Impact: a closed document followed by a partial/non-JSON suffix could yield `incomplete:false`. Affected path: the same `diagnostic-filter.cjs`. **Fix/verification:** banner exemption is pre-document only; final completeness also checks unprocessed bytes. Compact/pretty documents plus partial/full/invalid-UTF8 suffixes across chunk boundaries passed after the `[]\nF` regression failed.

4. **P2 — Complete JSON events without LF did not reach readiness.** Impact: valid marker objects could remain buffered until another newline, exhausting a one-time check. Affected path: the same `diagnostic-filter.cjs`. **Fix/verification:** incremental object-boundary framing; marker-before-array-end and closed documents without LF now pass. Truncated live arrays still remain incomplete evidence.

5. **P3 — Basename-only matching admitted foreign “trusted” emitters.** Impact: same-named foreign processes could be classified as a relay or sandbox reporter. Affected path: the same `diagnostic-filter.cjs`. **Fix/verification:** exact reviewed system-image paths, preserving logger PID/nonce and subject/window matching; foreign-path negative tests passed. This is a source filter, not attestation of native emitter identity.

6. **P3 — Unconditional gap text overstated utility evidence.** Impact: an early failure could imply live parent/group verification or a readiness marker ran. Affected path: `/private/tmp/graph-startup-diagnostic-corrected.noindex-Rebbuk/diagnostic.cjs`. **Fix/verification:** conditional association/child-close claims and explicit no-marker wording; failure and positive-source cases passed. This run's saved record correctly reports no marker and no live utility association.

## Source Preparation and Verification

The new copy uses the documented live `json` style, handling bounded JSON arrays/objects rather than assuming NDJSON. The packet changes only isolated cwd and its matching policy path. Canary code, deny-default policy, mandatory GUI denials, target environment, clock, source/revision/owner checks, and cleanup gates remain unchanged. `job-run` remains prohibited. No helper/guard/controller or product source was changed.

- New packet: `1037` bytes, SHA-256 `246bfbdec04bcf4900d887c3ba42658aea81a4f9cd6d88332a2f5292cb7e4fe3`.
- Command digest: `3083bcd5e78439c0ce3466276b0612c82127c1a2d6382fa9c6c04d1df92252c1`.
- Filter: `9347` bytes, SHA-256 `5c53b6484437086e2193439d354234e4efeab4a991870b76fe56ba7c9c51322e`.
- Source-only final result: **31/31 passed**, plus exact standalone stdin-boundary and shell/JavaScript syntax checks. Independent final source review found zero outstanding/new findings in the reviewed delta. Revision1/revision2 inputs and earlier RED/GREEN receipts were retained.

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-startup-diagnostic-corrected.noindex-Rebbuk/{diagnostic-filter.test.cjs,observer.test.cjs,json-stream.test.cjs}
```

## Saved Native Evidence

```text
/private/tmp/graph-startup-diagnostic-corrected.noindex-Rebbuk/startup-13-29d4c353-4daf-4d90-803e-906f452a582c.jsonl
```

A separate bounded, stable, no-follow private-file read verified `735412` bytes and `12` records. Whole-file SHA-256: `f9565b2aae5fc261d472760342c04d072e5b9080bc89ee15ec4368eb28fa1d6c`. Final-record SHA-256: `bdbd8fa39ed25d30301f3bb9f6ceb6feb99399f9ed5af49912b12c5d97cf7659`, matching runtime output. They are different hashes. The private final record does not attest its own later flush.

**4/4 saved-data checks passed**, `41.909084` ms; no helper import, native process probe, job control, or OS-log query occurred during those data checks.

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-startup-diagnostic-13-evidence.noindex-aojAsz/verify-saved-result.cjs
```

Sanitized observation/check receipts:

```text
/private/tmp/graph-startup-diagnostic-13-evidence.noindex-aojAsz
```

## Unresolved Evidence and Remaining Work

The utility produced 32 counted stream bytes but no retained error text or selected OS event. Readiness and full-window coverage are false; evidence is incomplete. **Neither the exact rejected option/resource/permission nor absence of denials is established.** Changing to the documented format did not unblock this check, so a format-only fix is not demonstrated. No guessed permission widening or launcher rewrite is justified.

A genuinely different diagnostic needs separately approved, narrowly bounded access to the log utility's own error information while preserving privacy and keeping TockTeam closed. No new diagnostic is authorized by this report.

Graph build, in-app verification, four screenshots, publication, final approval, and custody remain held. All prior `.7/.10/.12` history, failed inputs, journals, user/shared source, and settings remain untouched. Six helper source hashes and G2 proof/test hashes are unchanged. Repository status before this report: `161` tracked changed paths, `252` untracked paths, zero staged. No staging, commit, push, app, browser, or product release occurred.
