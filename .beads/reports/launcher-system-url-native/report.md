# Native Command-Link Preparation

The first-party sender now constructs one process-addressed macOS URL AppleEvent for the fixed offline command-link fixture. It only targets an already-running private installed app owned by this proof worker. It does not launch or activate an app or change URL registration or defaults.

The helper accepts bounded JSON on stdin. Inspect captures the kernel process and parent start times; delivery rechecks the complete target before and after capturing its process serial number, after the nonprompting permission check, and immediately before the one send. Permission denial and stale targets stop delivery. The injected core contains no real permission or send call.

The actual pinned-Xcode RED ran 16 fixture cases against the refusal stub and failed 28 assertions as expected. GREEN ran 29 expanded cases with five fake send callbacks and zero native effects. The real helper was compiled to an object only. Both compiler groups and the fixture group were retired and the original private test root was removed. This is offline implementation evidence; no real helper, Electron app, TCC query or AppleEvent was executed.

The repository test uses the existing toolchain resolver for portability. Its first run failed before compilation due to a shadowed compiler variable; the corrected second run passed all 29 injected cases and the helper compile-only check. The original failure is retained. The pinned-Xcode runner and source/SDK pins are retained separately and are the source of the pinned-toolchain claim.

Verification commands:

- Pinned Node: env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 TMPDIR=<owned stage> /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap <GREEN stage>/tests/raycast-system-url-delivery-native.test.mjs
- Portable repository check: same Node/environment with tests/raycast-system-url-delivery-native.test.mjs.

All three review references were applied to the core, real wrapper, fixtures, runner and cleanup paths. Confirmed findings: 1 proof-runner finding, fixed; 0 product findings.

1. [P2] The portable runner initially shadowed its compiler path with a ChildProcess variable, so the check failed before compiling. Affected path: tests/raycast-system-url-delivery-native.test.mjs. Fixed by naming the toolchain path clang; the second actual run passed.

Unverified: real native delivery, installed receiver correlation, LaunchServices registration/default routing and full goal acceptance. This preparation closes none of those gates. The next step is the reviewed host integration and one owned inactive-app native delivery check.
