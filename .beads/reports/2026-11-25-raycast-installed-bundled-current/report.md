# Bundled Commands on the Current Signed Mac App

The signed `78aa9a81` app ran all three bundled commands in a disposable installation and reopened the same private profile.

- **Google Translate** saved the **Auto-Detect -> French** language set and offered it after restart. [Google Translate Capture](images/packaged-bundled-google-translate.png)
- **Kaomoji Search** found **Upside Down Lenny**, reported the expected test clipboard refusal, and stayed disabled after restart. [Kaomoji Search Capture](images/packaged-bundled-kaomoji.png)
- **Can I Use** displayed all 14 browser rows for `Node.textContent`, preserved its query and preferences, and reported the expected test browser refusal. [Can I Use Capture](images/packaged-bundled-can-i-use.png)

Both app sessions quit normally. All four focus checks reported zero focused windows. The three captures show only the app at an emulated 1512 × 949 CSS pixels at 2× scale, in the built-in dark theme. The renderer exposed no Node globals. Both sessions logged the known Desktop IPC sender diagnostic. The renderer reported zero uncaught errors and failed requests. [Installed Result](evidence/installed-result.json)

The initial run stopped before launch. The wrapper’s `0077` file-creation mask changed the copied symbolic links from `0755` to `0700`. The same transformation reproduced the complete rejected fingerprint. With `0022`, the copy matched the signed package. The supervisor recorded zero remaining processes after both attempts. The app copies, private profiles and temporary directories were removed, and macOS’s two default link-handler identities matched before and after. [Copy Diagnosis](evidence/copy-diagnosis.json) · [Cleanup](evidence/retirement.json)

This covers three of fifteen command rows for this signed build. The twelve reviewed commands, native effects and physical keyboard and VoiceOver remain open on the current release. The earlier complete matrix remains at `c0dd8e5f`.
