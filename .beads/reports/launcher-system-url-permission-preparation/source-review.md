# System URL Permission-Only Source Review

Review result: 0 confirmed findings. All three review references were applied: code simplification, security and hardening, and performance optimization. This is a read-only source review of the permission-only checkpoint, not approval to invoke a permission query or prompt.

## Reviewed Pins

- scripts/raycast-system-url-delivery-native.h — b77dd3e2b7f7a96f7abfc6ca7c788ab7c9ad37c0f032331d81b5ac6ad6709e7f
- scripts/raycast-system-url-delivery-helper.mm — 2f575c7b3d64b73bbf019feacc1691d0f8f083bf40a9b95b40278b738d073e23
- scripts/raycast-system-url-delivery-host.mjs — 447ac04e30348382a93a583512fe6c2ee5114f2d0dd13c055700e5a85686194e
- tests/fixtures/raycast-system-url-delivery-native.mm — 425902725ff36dd42c6c834f9e86a823042cf186aec0ad9eeb34080e15f9156b
- tests/raycast-system-url-delivery-native.test.mjs — 519a0f3be995e38153687b8d5d92131a35b61ec0e7da63d39aec998186f8cb4d
- tests/raycast-system-url-permission-request.test.mjs — 4bb38fc3589654acecf1afd71e9f96e96454352d70e841020a8b1f1c8627dc98
- scripts/raycast-system-url-delivery-proof.mjs — f2d8320a4bcd73beb4bab2cbdab9505e34f5870b432c058827e3f6de53403cfb
- tests/raycast-system-url-permission-mode.test.mjs — b41f7d6e7ec4132afa1b18d22449e4c8593737daf9d15d2e4568f14c81178dab
- tests/raycast-system-url-delivery-helper-pins.test.mjs — 540ed599f6191a7fb016c23e27183c118850d065451518e564c065a2f9085a17
- src/user-raycast-process-target.h — d11db822cbcabf25cc1409d439b6ae03b5213f839c122d2f1d60ac1cc5f9a7b6

The helper pin fixture lists exactly the compiled helper, native header, and process-target header with hashes matching the current files. The private-stage permission-expanded TAP records 9/9 tests passing, including 29 delivery cases and 41 permission cases; the C++ fixture reports nativeEffects=0. The same stage records noEmit exit 0. I did not rerun tests or compilers.

## Findings

None in the reviewed source checkpoint.

The permission core is structurally separate from delivery: TockTeamRequestSystemURLPermission accepts only approval, target identity, current-target, address-capture, and permission callbacks; it has no URL, event-construction, or send callback (native header lines 123–147). The native helper calls AEDeterminePermissionToAutomateTarget with the fixed GURL event class/id and askUserIfNeeded=true, checks a dedicated Boolean approval, and reports the raw OSStatus separately from authorized (helper lines 248–290, 302–312). It creates a PSN address descriptor for the permission API; it does not construct a typeAppleEvent or call AESendMessage in this route.

The target is bound to the private installed app path, current uid, exact child pid/group, parent pid/start time, bundle ID, executable, and kernel start time. GetProcessForPID captures the address for that PID; the target is revalidated before and after capture and after the permission API. The helper also refuses an active or terminated app at each check (native header lines 63–102, helper lines 124–173 and 248–290). This covers stale PID reuse and foreign-target refusal at the source boundary.

Host input has distinct inspect-permission/request-permission operations and an exact schema with approvedPermissionPrompt=true; delivery approval and URL fields are rejected. The flow inspects once, requests permission once, rechecks the original receiver around both calls, preserves raw OSStatus, and performs no retry or follow-on delivery (host lines 155–239). The permission call wait is capped at 120 seconds with a 16 KiB output cap; input is capped at 8 KiB with a two-second read deadline. Owned child-group retirement is asserted in finally (host lines 23–91, 190–203). The prior nonprompting delivery path still uses askUserIfNeeded=false and its existing no-reply/no-interaction send flags.

The fake-only fixture exercises refusal, malformed/stale/foreign targets, invalid PSN descriptors, target changes before and after the query, missing callbacks, and varied OSStatus results. The permission core has no send callback, and the fixture asserts zero sends for its 41 permission cases. No test invokes Process Manager, TCC, a permission prompt, or AESendMessage.

## Scope Notes

- The pure permission-mode guard requires explicit approval, exact scene, disposable single-install mode, and canonical helper proof path plus lowercase SHA-256. Its separate packagedProofScene mode test is waiting on the separately owned runner integration; I do not count that pending integration as a defect in these permission-source files.
- The actual packaged runner is not in this review. A fresh user authorization must gate any future invocation that could show the macOS Automation prompt.
- No actual OSStatus, TCC prompt, permission setting, SecurityAgent, AppleEvent send, packaged app, or installed behavior was exercised. The review establishes only source and fake-only regression correctness, not that macOS will grant permission or display a prompt as expected.
