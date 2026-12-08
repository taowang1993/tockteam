# Local Release Verification Branch

The local release branch f0703077 combines the reviewed release workflow at 6cdf4b7b with the clean editor stylesheet build and the three Linux smoke and report corrections. It also carries the linked-directory CLI fix from the host checkout and applies the same entry check to the installed report validator. Both commands previously exited successfully without running when invoked through a linked directory. The new tests prove they reject incomplete or invalid evidence.

A frozen install passed the dependency policy checks for the candidate. The source build produced 208 files. All 66 launcher assets and five runtime entries matched the held signed 1bcea8cf archive byte for byte. The launcher stylesheet differed by a single character in the KaTeX version label, from 0.18.7 to 0.18.9. TypeScript passed and 106 focused tests passed with one skip. The Mac distribution checks used fixtures.

The candidate validator accepted the previously captured local Linux install report at its original source revision. The release checks continued to refuse a baseline-only rollback row and stale hosted evidence. The branch remains local. Live Mac and iPad observations, fresh hosted install reports, Linux rollback, Apple signing and notarization remain open.
