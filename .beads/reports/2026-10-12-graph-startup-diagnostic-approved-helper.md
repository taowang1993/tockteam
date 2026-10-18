# Approved Helper Diagnostic Result

## Outcome

**The corrected check ran once in the existing approved helper chat and failed before logging readiness. No helper prepare or target release was sent. TockTeam stayed closed.**

The corrected delivery passed its hash guard and used the original approved route: reader PID `50141` → shell PID `50135` → owner PID `38277`, parent `1212`, group `38277`. This is the observed route association, not owner executable/version, ABI, or kernel-birth eligibility.

`/usr/bin/log` PID `50144` exited with code `64`, no signal, approximately 8 ms after spawn. At the planned 150-ms readiness check it was already closed. The gate failed with `diagnostic reader must remain live before readiness marker`. No readiness was established and the startup test did not begin.

The specific corrected invocation is **spent and stopped**. Although zero prepare sends means the `.12` broker prepare allowance was not consumed, that does not authorize another invocation, reset, substitute owner, fallback, or new clock. `.7`, the consumed `.10` attempt, prior failed inputs, and historical custody remain unchanged.

## Cleanup and Timing

- The only recorded diagnostic utility is `/usr/bin/log`; its ChildProcess exit and stream close were observed. No child signals were sent.
- Two fixed census sends occurred: current-route admission and final recorded-family closure. No job-prepare, job-run, job-stop, or job-status request exists.
- The final census contains no recorded utility PID `50144`, intended detached group `50144`, or known recursive family. Cleanup is not reported unresolved.
- **Live log-utility parent/group were not independently verified**: it exited before the planned association census. The utility group/parent came from spawn intent. No utility kernel birth or unobserved/rapid/detached descendant closure is attested.
- Original invocation clock: raw evidence flush `248.744666` ms, runtime-observed final-record flush `252.618250` ms, return `252.650208` ms. No clock restart or deadline extension occurred. The outside tool footer separately reports exit `1`.

## Confirmed Findings

**Total confirmed findings: 1, in diagnostic reporting only. No original startup code/policy cause was established.**

1. **P3 — Unconditional gap text overstates utility evidence.** Impact: the frozen program says the log reader has live census parent/group verification and the marker has observed exit/close even when it stops before those steps, potentially overstating ownership evidence. Affected path: `/private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/diagnostic.cjs`. **Fix/verification status:** independent source/data review confirmed the defect. This handback corrects the claim: only the log ChildProcess exit/close and final numeric PID/group/known-family absence were observed; live utility parent/group and birth were not verified, and no readiness marker was observed. Frozen source and evidence were not rewritten. A future code correction and native verification remain unapproved/unperformed.

## Missing Evidence and Separate Concerns

The capture counted 32 bytes across its streams, retaining no selected events or raw stderr. Full-window coverage is false and evidence is incomplete. The exact reason for the utility's exit is unavailable; **empty/incomplete capture does not prove absence of a denial**.

A source-only local-manual check found a plausible command-format concern: `/usr/share/man/man1/log.1` lists `default | compact | json | syslog` for `stream` and documents `ndjson` under `show`; the frozen command uses `stream --style ndjson`. This may explain a usage-style rejection, but exit `64` and 32 discarded bytes do **not** establish which argument, permission, or resource caused the exit. This concern is not counted as a confirmed runtime bug.

The original `.10` `/usr/bin/env`/dyld `SIGABRT` remains unexplained. No fresh helper startup or original-failure reproduction occurred. Graph build, app verification, captures, publication, acceptance, and custody remain held.

## Evidence and Verification

Owned private journal:

```text
/private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/startup-12-15333c48-15fd-470b-a9c7-6678b1612303.jsonl
```

Stable non-following read: `735472` bytes, `12` records; whole-file SHA-256 `0788b5f25af15dd685c45cbecf382d0df4708679f3133a3482e67e533a97dcaf`. Final-record SHA-256 `44c62b580676884a1e52afc5b0e2b2ec3d8e53140ba491fe28a54acf83502b63` matches the runtime output and is **not** the whole-file hash. The private final record does not attest its own later flush.

Corrected invoker SHA-256 `697480a02fb0f559b6997d13ccdb71d0cf52046cd33cae53004b2a513d7aba30`; corrected shell SHA-256 `b995c6ddd768f5aa714d704d6005505c35b5be950459bbcfc4212596e65bab71`. Previously failed input hashes remain unchanged.

Before dispatch: **16/16 source/fake-boundary tests plus the standalone stdin-boundary assertion passed**. After completion: **5/5 saved-evidence consistency checks passed**, `43.205834` ms, including route/artifact association, no job request, recorded-family absence, acceptance/timing limits, and the manual concern.

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-startup-diagnostic-12-evidence.noindex-3AMOta/verify-saved-result-repeatable.cjs
```

Saved evidence checks and sanitized observation:

```text
/private/tmp/graph-startup-diagnostic-12-evidence.noindex-3AMOta
```

These data checks are not a fresh process probe, successful startup, complete containment, or product acceptance. Native lifecycle/cause/coverage/product flags remain false. The six installed helper source hashes, G2 proof/test hashes, and frozen `.10` journal hash remain unchanged. No app/browser, user settings, protected/shared source, historical session data, staging, commit, or push was changed. No retry was performed.
