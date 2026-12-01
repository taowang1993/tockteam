# Command-Link Recovery

The signed C6 closed-app and running-app file checks passed. Both macOS default link handler records matched. All 44 observed processes retired and the verifier removed its private working directory. Live command-link delivery and the handler comparison across delivery remain open.

If the closed-app link was verified and the temporary copy cleaned up before approval expired or the Mac locked, the pair can resume at the running-app check. The new run checks the exact closed-app result, compares both current handlers to the saved baseline, and waits for fresh approval. It refuses an earlier running-app launch or uncertain launch state.

The regression failed on the earlier runner. Six recovery tests and five existing tests passed after the change. The CLI refused an absent result before reserving a session. [Verification](evidence/verified-readiness.json)
