# Current Command-Link Verification Preparation

The cold and warm macOS command-link checks now use signed build 78aa9a81. The cold check has a sealed private launcher and a seeded profile. The warm check will create its own private installation during the live run. Both file checks and the paired preflight passed. The observer read both default link-handler records. [Evidence](proof.json)

The signed extension worker also ran the exact cold-link fixture. It received the Unicode argument and fallback text, wrote the expected marker, preserved the selected primary command, and retired. Its private profile and temporary files were removed.

The paired runner refused the older configuration and a run without approval. The test app stayed closed. Actual macOS cold and warm link delivery remain open, including the final handler comparison around the live launches.
