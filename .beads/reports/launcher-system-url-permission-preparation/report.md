# TockTeam Automation Consent Preparation

The separate permission-only route is prepared at source commit f0c8e6691c0f7196f3c8028f00b34325deba9cd5. It can request macOS Automation consent for one exact already-running private TockTeam Desktop process. It exits after recording the raw OSStatus and checking that the same inactive target still exists. It does not construct a URL AppleEvent, send a link, execute an extension command, or change a protocol handler.

The user's screenshot shows ChatGPT → System Events enabled; no TockTeam Desktop target is shown. That is not evidence of this permission. No new live query, prompt, app launch or URL delivery was performed during preparation. The actual sender attribution remains unverified. A returned noErr may mean permission already existed; it does not prove a dialog appeared.

## Verification

- 148 distinct tests across eight focused files passed, with zero skips: 47 consent/delivery tests and 101 runner/scene tests. The injected native fixture includes 29 original delivery cases and 41 permission cases; all native-effect callbacks remain simulated.
- The original nonprompting delivery path and its regressions pass. Consent has its own approval, schemas and fixed 120-second wait; delivery still refuses to prompt. Missing approval, malformed/foreign targets, invalid process descriptors, stale targets before and after the callback, denial and varied raw statuses are covered.
- Four behavioral RED checks preceded implementation: consent callback, request encoding, flow, and exclusive mode. The initial noncanonical TMPDIR setup failure is retained separately and is not counted as behavioral RED; its empty owned directory was removed, and the actual RED used a canonical private TMPDIR.
- Full nonincremental TypeScript check passed with empty diagnostics. The real helper compiled for arm64 and x86_64 with macOS 12 minimum; it was never invoked. Its compiler group retired. Existing unused-parameter/function warnings are retained in the compilation receipt.
- Root and an independent strong reviewer applied all three review references. Total confirmed source findings: 0. The exact reviews are copied beside this report. All ten committed source blobs were independently compared with their reviewed bytes; Git was clean after the source commit.

## Prepared Mac Step

verification.json contains the exact proposed argv, signed base-package proof and helper proof. That invocation requires fresh explicit approval for the consent check. It creates one disposable private app copy and an empty private profile, preserves HOME, passes --use-mock-keychain first, keeps the app inactive, and skips command fixtures, skins, Launcher UI, Playwright and the unrelated native-addon load. It takes one identity inspection and at most one consent call, then quits and removes only the owned app copy after complete process retirement.

The fixed helper is 142672 bytes, SHA-256 736843849a03407334af957a7d79abc45f307a3ce7efc90c00b0608c6bae8ef9. Its proof is /Users/taowang/projects/tockteam/.cache/raycast-system-url-permission-helper.noindex-Iq2EGV/helper-proof.json, SHA-256 7e27f32a13ee7d6a4e662e81236c46148b7063b237c62eaf976600478b6800e0.

Denial, timeout, changed target or unexpected SecurityAgent remains non-success; there is no automatic retry or follow-on URL delivery. The existing supervisor stops on a newly appearing SecurityAgent. Whether this Automation request presents through that process remains unverified. Actual macOS authorization, command-link delivery, native/installed/human acceptance and the full compatibility goal remain open.

## Ownership Incident

A test worker wrote a draft to the shared work/raycast-system-url-delivery-native.mm path without first checking absence. Its prior contents are unknown. That path was left untouched afterward and was not used for implementation. The candidate was reconstructed from repository source in a fresh private 0700 directory using exclusive file creation; Root reviewed it and verified that all original delivery assertions were preserved. This is a workflow incident, not a confirmed product defect.

Raw evidence is retained at /Users/taowang/Documents/Codex/2026-10-31/read/work/system-url-permission-source.noindex-QQdJRf. The separate private SVG renderer refresh remains in progress. The full goal remains incomplete: 13 families; original 37 groups, 131 clauses, exactly three exclusions and six extra controls.
