# Actions Keyboard Check Preparation

The current Mac candidate d7d9d15f has a private Actions test profile with seven verified files. It uses the first-party command from the December 5 installed check, with separate triggers for refreshing Actions and removing the submenu. The preparation reused the current signed archive and created no app copy. [Prepared Profile](evidence/profile.json) · [Installed Actions Check](../2026-12-05-raycast-action-search-composition-installed/report.md)

In headless Chromium, the exact signed renderer kept the draft and selection through the refresh. The approved command lost its submenu and restored the parent query and focus. The rehearsal accepted one Return for each current action and observed zero obsolete callbacks. It refused a missing owned command. Chromium used simulated text composition and an in-memory bridge. The successful rehearsal verified retirement of the original browser group and removed its profile. [Observer](evidence/actions-keyboard-observer.mjs) · [Rehearsal](evidence/rehearsal.json)

The first rehearsal loaded a process helper that rejected macOS’s nobody UID. The profile readback found no open files or live process with the profile path, and the test profile was removed. The first group’s full retirement remains unverified. The corrected rehearsal used the helper from d7d9d15f. [First Profile Cleanup](evidence/first-profile-cleanup.json)

## Physical Check

The private profile and observer are ready to attach to an authorized guarded session. The existing date and confirmation keyboard route admits its own fixed command. A live Actions run needs a guarded route that admits this exact private Actions command and uses the current archive. The iPad checks have their existing preparations.

1. In **Installed Actions Search Check**, open **Actions** with Command–K and type `Open`. Select the query, then use Japanese input to type `nihon` to get marked **にほん**. Pause while **Open Home** appears. Check that the draft and its focus stayed in **Search Actions**.
2. Commit **日本**, then use Return to run **日本語を開く** once.
3. Reopen **Actions**, search for `Continue` and press Return to open **Continue Later**. Compose **にほん** and pause. When **Search Actions** returns with `Continue` and **Continue Task** is selected, use Return to run it once.
4. Wait for the observer to record both callbacks, then quit the temporary app.

The physical keyboard and guarded display checks are open.
