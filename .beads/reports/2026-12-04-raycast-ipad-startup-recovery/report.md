# iPad Keyboard Check Startup Recovery

The December 4 launch on signed e52fc640 stopped before the check form opened. The launcher and the test runner loaded byte-identical process-tracking modules from different paths. Each module had its own process registry, so the runner rejected the launcher’s registered child.

The exact import paths reproduced the rejection in a background check. After both imports resolved to one pinned module, the launcher started a disposable process and the runner observed and stopped it. [Verification](proof.json)

All 110 observed processes from the failed attempt exited and both default link handlers matched. The temporary app, private profile and runner scratch were removed.

The replacement uses the same signed e52fc640 package. Strict signature verification and all 17,846 protected-file checks passed. The iPad was detected as an extended Sidecar display. The earlier timed date and accepted VoiceOver result carry forward. Physical keyboard focus remains to be checked. [Verification](proof.json)
