# Owned Native Menu Popup Capture

The installed iPad menu runner can now record a single popup belonging to the disposable TockLauncher process. It checks the process identity, the popup’s window level, its anchor and its iPad bounds, and uses a ScreenCaptureKit filter for that one window. The helper checks existing Screen Recording access before capture and keeps any image in the private verification folder for review. [Apple’s ScreenCaptureKit window capture documentation](https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-in-macos)

The Swift selector self-test and ten runner tests passed. File verification matched the signed package and helper. The tested approval paths keep the ordinary menu and VoiceOver check available separately. Invalid or unapproved requests stopped before any app launch or pixel capture.

The actual popup still has to appear as a shareable window owned by the test app during the live Mac session. Live pixels, contrast, keyboard input and VoiceOver remain unverified. The six previously accepted interactions stay complete. Fifteen items remain across 23 tracker records.
