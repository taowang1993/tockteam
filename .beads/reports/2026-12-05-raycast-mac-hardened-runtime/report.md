# Mac Distribution Hardened Runtime Check

The pinned Electron Builder 26.15.3 signing configuration selected the default entitlements for bundled Node and the scoped Apple Events entitlement for the Finder helper. Both executable copies from e52fc640 passed strict local verification after ad hoc signing with the selected Hardened Runtime settings. The original app archive and executables matched their previous hashes. [Runtime Evidence](evidence/hardened-runtime-result.json) [Apple Hardened Runtime Documentation](https://developer.apple.com/documentation/security/hardened-runtime)

Node 24.20.0 completed the JIT check in its main thread and a worker. The Finder helper returned the exact path and metadata of the owned test bundle. The original executables passed the same checks. Two setup attempts exposed a V8 fixture syntax error and a mismatched fixture field name. All three attempts retired and removed their temporary binaries. [JIT Fixture](evidence/runtime-jit.mjs) [Cleanup](evidence/retirement.json)

The release record includes this check under build and staging. Developer ID signing, Apple notarization and live release acceptance remain open.
