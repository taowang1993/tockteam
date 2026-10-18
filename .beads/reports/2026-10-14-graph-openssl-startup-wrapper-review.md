# Graph OpenSSL Startup Wrapper Review

## Status

Beads task: `tockteam-nq5v.23`. The independent source review confirmed **2 findings**. Both are corrected in the new disposable setup and pass Parent's focused checks. Independent source rereview (Graph Startup Check .10, sequence 131) found **0 remaining confirmed material findings**; this is not runtime acceptance. At source-review completion, the approved check had not started. Subsequently, Parent's hygienic inert pre-cold recheck passed at `2026-10-14T06:59:05Z`; one normal async launch was reported by the liaison at `2026-10-14T07:01:17.687Z`, with new managed ID `1f97f64f-ce68-4054-91da-425704d2be9f`. That timestamp is receipt delivery, not an independently observed host fork time. Parent subsequently verified six complete actual SDK-projected tool returns: the target passed with `v24.21.0\n`, code 0 / signal null, two qualifiers, one prepare/run/status/stop, and recorded native-job cleanup. These facts come from the saved status projection, not the launch receipt or malformed final-answer transcription. Full results and the separate final-copy finding are documented in `/Users/taowang/projects/tockteam/.beads/reports/2026-10-14-graph-openssl-startup-check.md`. No Electron, browser, capture, or publication is authorized.

Only new Parent-owned inputs in this root were changed:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-openssl-startup.noindex-Ar5P6m
```

## Confirmed Findings

1. **P1 — Inherited Perl startup settings could run additional code before the inert checker.** Impact: the original bare Perl invocation did not establish the intended pre-Node assurance. Affected paths: fresh-root `startup-task.txt` and `qualification-self-check.mjs`, plus Parent's prelaunch invocation convention. Fix: every current Parent, production, and fixture checker invocation explicitly clears `PERL5OPT`, `PERL5LIB`, `PERLLIB`, `PERL_LOCAL_LIB_ROOT`, `PERL_MB_OPT`, and `PERL_MM_OPT`, then invokes `/usr/bin/perl -T`. `HOME` and `PI_GUARDED_SYSTEM` remain intact. Verification: the exact-command assertion failed before the production-wrapper correction and passes afterward; the corrected taint-mode checker ran successfully, and the fixture checks preservation of both required variables. Those six variables were unset when inspected, so this is a confirmed wrapper weakness, not evidence that earlier checks executed injected code. Status: corrected, Parent-verified, and cleared by independent source rereview.
2. **P2 — The required Perl-source fingerprint was absent from qualification evidence.** Impact: the task demanded a comparison neither qualifier output nor redirected Perl output supplied. Affected paths: fresh-root `qualify.mjs`, `startup-task.txt`, and corresponding new grant/pin references. Fix: the qualifier uses existing `readCaptureFile` with a 65,536-byte bound to compare the current checker source against an independent expected SHA-256, then emits `prelaunchScriptPinMatched` and `prelaunchScriptSha256`. Both qualification gates explicitly require those fields. Verification: a synthetic changed checker file was accepted before the fix (`code=0`, expected rejection), then rejected after the fix; that synthetic file was never executed. The positive fixture verifies the emitted fingerprint and match flag. Status: corrected, Parent-verified, and cleared by independent source rereview.

## Focused Verification

The final fixture run passed **6/6** checks: approved command hygiene, incorrect configuration SHA, incorrect configuration inode, changed checker bytes, unchanged inputs with complete fingerprint output, and rejection of the previously consumed owner PID. Contracts in these tests are synthetic; no native factory, controller, broker, or job is instantiated.

Exact focused command:

```bash
set -e
root=/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-openssl-startup.noindex-Ar5P6m
/usr/bin/env -u PERL5OPT -u PERL5LIB -u PERLLIB -u PERL_LOCAL_LIB_ROOT -u PERL_MB_OPT -u PERL_MM_OPT /usr/bin/perl -T "$root/prelaunch-config-check.pl"
/usr/bin/env -u PERL5OPT -u PERL5LIB -u PERLLIB -u PERL_LOCAL_LIB_ROOT -u PERL_MB_OPT -u PERL_MM_OPT -u NODE_OPTIONS -u NODE_PATH -u NODE_CHANNEL_FD -u NODE_CHANNEL_SERIALIZATION_MODE NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node "$root/qualification-self-check.mjs"
```

The fixture also performs the same hygienic inert recheck immediately before each reader Node starts. A separate Parent inert recheck followed by `check-source-pins.mjs` passed all seven unchanged guard-source pins, 20 library leaves, 15 cache leaves, full nine-field configuration and packet identities, both file SHAs, complete command digest, compiled-policy SHA, and refrozen task/helper/grant pins. Whitespace checks completed without diagnostics; no fixture directories remained. Source readers completed synchronously; no native/app tree was started by these source checks.

## Refrozen Inputs

- Task SHA-256: `ae4cd48588bccab61366043a9f87579a285950da51622eb8c2d6ec7cfed91325`.
- New grant SHA-256: `ed1ca6b471fd5217e9881d0ffc550ea8befd424ad944773db7ee0d14c6ae7e86`.
- Qualifier SHA-256: `e0c6599a28a14b9f909cebd898808c05bcdeae959dd2b7218590b288299390d8`.
- Unchanged inert checker SHA-256: `0ff4ebed50e338196727e51e0349a793a2aa2a2d6de9da722617cec2c7f4d4fc`.
- Fixture SHA-256: `1ccd0bf68b5149d48607fd3514be4282c70f65af0923fa588d0a74dc771146e8`.
- Source-pin checker SHA-256: `1e32c5f4fd79dfef2ea6dc984df2797939e99f0ceb2c8c8e2fc3e1ba3c2093d1`.

The packet (`35b07e13…`), proposal (`9d407eaf…`), complete command digest (`00851cb2…`), compiled-policy SHA (`46eec375…`), configuration bytes/full9 identity, exact single-file read permission, 60-second/64-KiB native limits, and public four-tool definition are unchanged. No guard, product source, inherited profile, or permission expansion was modified. Historical roots, receipts, reports, C/21, PID `48389`, Gallery entries, and earlier screenshots were not touched. The dirty repository and shared extension paths were inspected only; neither index contains staged paths, and no commit or push was performed.

## Remaining Gates and Limits

Independent source rereview has passed. Immediately before the cold managed owner starts, Parent must repeat the hygienic inert check. The first full9/NF/held-FD/SHA qualifier must succeed before prepare because its driver initializes OpenSSL inside prepare. A second identical qualifier is required after valid preparation and before conditional release; detected drift or unknown evidence forbids release and requires stopping only the returned new owned job once. No retry, clock renewal, or broader access is granted.

These checks attest observed file identities and bytes at inspection time. They do **not** atomically bind bytes to Node's later `fopen` or to a prior script execution, and do not promise hostile-race protection. Owner binary-version/mapped-image provenance and full historical broker/descendant closure remain unattested. Graph/Desktop verification, the four screenshots, and human visual acceptance remain pending.
