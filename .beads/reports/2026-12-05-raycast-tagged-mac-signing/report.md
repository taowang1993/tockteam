# Tagged Mac Release Signing

Both tagged macOS package jobs now use the existing Developer ID and notarization configuration after staging Desktop. The signature and notarization checks must succeed before the release artifacts can upload. Version verification and the installed-evidence gate still apply. [Release Workflow](../../../.github/workflows/release.yml)

The Mac signing step reads six GitHub Actions secrets. Set MAC_CSC_LINK to the Developer ID certificate and MAC_CSC_KEY_PASSWORD to its password. Supply APPLE_TEAM_ID, APPLE_API_KEY_P8 with the contents of the .p8 key, APPLE_API_KEY_ID, and APPLE_API_ISSUER for notarization. The runner gives the packager a private key file and removes it when the signing step exits. [GitHub Actions Secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) · [Electron Builder 26 Notarization](https://www.electron.build/v26/docs/notarization/)

Two regression tests failed on the original workflow. All 22 focused checks passed after the change, including both Mac architecture routes, failure before packaging on missing credentials, and key cleanup after a successful or failed packager invocation. The first full check lacked the UI package manifest in its isolated test files. The corrected check included that manifest. All observed processes retired and the isolated signer copy was removed. [Verification](proof.json)

Developer ID signatures, Apple notarization tickets, and hosted installed reports are still pending. A tagged release has not run for this change.
