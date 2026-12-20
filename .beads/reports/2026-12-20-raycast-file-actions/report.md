# File and Application Actions

December 20, 2026 · TockLauncher on Apple silicon · `6428c4e0`

**All five actions opened the expected file exactly once.** The test viewer received the same 73 bytes on each delivery. Each file path matched the request, and the viewer was visible and focused on the extended iPad display. Both **Open With** actions found exactly one matching application, **TockLauncher File Check**.

[Review 18 screenshots](review.html) · [Inspect the verification record](proof.json)

| Action | Launcher Result | Deliveries |
| --- | --- | ---: |
| Open With Viewer | Current Action.Open Succeeded | 1 |
| Legacy Open With Viewer | Legacy OpenAction Succeeded | 1 |
| Open With Viewer API | Direct Open API Succeeded | 1 |
| Choose an Application | Current Action.OpenWith Succeeded | 1 |
| Choose an Application (Legacy) | Legacy OpenWithAction Succeeded | 1 |

## What the Check Verified

The first launch opened a temporary text file through a named viewer. The second used a test-only file type and a temporary viewer registered as an alternate. Both chooser flows used the application list returned by macOS. The check selected **Open With TockLauncher File Check**, returned with **Back**, and verified the result.

The [installed check](../../../scripts/raycast-owned-application-open-runtime.mjs) matched each request to its reply, the command outcome and the viewer’s receipt. Request numbers restarted in the second session. Each session and request pair was unique. The viewer opened the requested path and checked the file length and SHA-256 digest. Its window displays fixed sample text, so the receipt establishes which file arrived.

Each launch used one extension process. Both processes exited after **Back to Search**. Both launcher sessions and both viewer sessions quit normally. Cleanup removed the temporary registration, viewers, profiles, installation and build. The TockTeam and TockTutor URL handlers stayed unchanged.

## Visual Review

**Confirmed product findings — 0.** The menus, chooser, status text and return to search were readable, with no visible overlap or clipping in the reviewed states. The launcher recorded no rendering errors or failed requests during the two checks.

The review covered 26 launcher captures and five viewer captures. The gallery includes 18 distinct launcher screens at 3024 × 1898 pixels, captured in dark mode at 2× with no active skin. Four repeated images, two smaller window checks, two screens listing installed applications and the viewer captures stayed outside the gallery. Offline tests verified image loading, search, navigation, zoom, sidebar controls and the narrow layout.

## Build and Limits

All 309 tests in 28 focused files passed, with no skips. Type checking passed. An earlier, broader run had one optional network speech test disabled. That run stopped before packaging. The fresh, locally signed build matched the previous build’s 208 compiled files. The isolated copy used a temporary identifier and omitted URL handlers. Its application archive and native helpers retained their verified hashes.

Automation acted inside the test app. The run used disposable files and a dedicated viewer. Opening with the system default application, third-party apps and physical keyboard input remain outside this result.
