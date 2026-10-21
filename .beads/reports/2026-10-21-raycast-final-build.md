# Mac Build and Quick Staging

Source checkpoint: `d9ec24d13a62081b09793f8c7759bdcd1d699419`. Finite verification child `tockteam-qwzg.7.7` is complete. The full handoff goal remains open.

The existing first-party root build and matching quick-stage path passed serially. All2,430recorded inputs stayed unchanged; the complete staged tree was unchanged during the root build, and staged Node24.20.0 retained SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. TockTutor's existing build manifest passed before staging. The exact build entry uses `scripts/build.mjs`; staging uses `scripts/stage-dsh.mjs --quick` after checking the matching source marker, so no full-stage fallback ran.

Static output checks verified26copied files across8plugin package families,47runtime notices (46exact upstream source files and one explicitly supplemental notice), the existing three bundled archive/child/resolution identities, and arm64/x86_64headers for the three native binaries. No binary, extension, helper or product module was run. An independent mechanical check revalidated current hashes and inputs. Commands, source/dist inventory, selected outputs, raw results and cleanup receipts are embedded in the [proof](2026-10-21-raycast-final-build.json).

Total confirmed findings in this build/static scope:0. The previously reported shared test-fixture setup-cleanup concern is a separate pending fault probe; it is not a confirmed product defect here.

All five bounded wrapper/root/group owners were terminal with one check each. Detached compiler groups use the existing helper cleanup. The admitted-artifact build root was checked absent before use and removed afterward. The complete182,304,987-byte pre-output inventory remains separately pinned at `/tmp/raycast-final-build-20261021-a-before.json` (SHA-256 `c7671d87ce6e443dde7f4aa6799173c1bd9a0489c0755242c87db7d81ca0d8ce`); it is not embedded. The final receipt covers selected staged files, not a complete post-stage census.

This does not establish final npm/ASAR/installed notice retention or distribution clearance. No GUI, native/font API, account, Keychain, installed run or product update occurred. The full-root suite, real-command boot/render/action/effect matrix, real sign-in/cleanup, guarded Desktop/native/accessibility/installed checks, earlier behavior decisions and human acceptance remain open. The source has a fresh development build; the installed app still needs a later approved package/update and Electron restart.
