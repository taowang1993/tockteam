# Saved Confirmation Choices After Restart

The signed Mac app at `0a3fbf12` returned the two saved answers to the extension before and after it quit and reopened. Each time, the extension reported the primary callback for the first question and the dismiss callback for the second. Three separate command processes supplied the observations across the two launches. [First launch](evidence/first-launch.json) · [After restart](evidence/second-launch.json)

In **Raycast-Compatible Extensions**, **Reset Confirmation Dialogs** cleared both answers for the selected command. A fresh read of the private store found both answers empty. The sibling command retained its opposite answers and ran its dismiss and primary callbacks in order. [Reset and sibling results](evidence/second-launch.json) · [Sibling command screenshot](images/confirmation-reopened-peer.png)

The fixture seeded four answers through the production confirmation store before opening the app. Physical use of the remember checkbox, focus and spoken VoiceOver remain open. The four dark captures used an emulated 1512 × 949 viewport at 2×. [Fixture](evidence/prepare.mjs) · [Settings screenshot](images/confirmation-reset-settings.png)

Both app launches quit normally. All 259 processes the supervisor observed stopped, and the temporary app and its private profile were removed. [Cleanup](evidence/cleanup.json)
