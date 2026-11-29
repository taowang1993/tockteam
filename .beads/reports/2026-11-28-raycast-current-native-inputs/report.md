# Current macOS Verification Inputs

The iPad menu check is staged against the signed 6c2a1de1 application archive. File-only verification checked the signature and the exact unclaimed installation, rejected an altered installation receipt, and passed the popup selector self-test. Popup capture remained disabled. Native menu placement, tracking, keys, spoken VoiceOver, and any approved popup capture are pending.

The Finder file-only run verified the same build, three pinned sample files, and the selected extension fixture. It leaves Finder selection, visible Reveal, the Automation outcome, and its future disposable installation unverified.

The selection and Paste file-only run verified the current package and separate test receivers. Live selected text, Accessibility denial, and Paste remain pending.

No app launched during these checks. Each live verification requires its own approval.

## Sidecar Menu Preparation

The native menu runner now recognizes both display names reported by macOS for the Sidecar iPad. It uses the corrected process checker from signed build `6c2a1de1` through the launch and retirement paths. A detached test process passed ownership and retirement on the same Mac process table. Eight placement cases passed, including refusals for other displays and inconsistent geometry.

The existing staged menu app passed its file check and remained unclaimed. The launcher refused an earlier configuration and a run without current approval. The popup selector self-test passed, and popup capture stays gated by its own approval. Actual menu placement, keyboard, VoiceOver, and popup capture await live verification. [Sidecar Menu Evidence](sidecar-menu-preparation.json)
