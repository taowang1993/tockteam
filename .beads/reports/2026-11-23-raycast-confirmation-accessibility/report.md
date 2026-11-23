# Confirmation Dialog Accessibility

The confirmation used by Keyboard and VoiceOver Check exposed its title, description, both buttons and the **Do Not Show This Message Again** checkbox in Chromium’s accessibility tree. The check ran the preload from the signed Mac build at 0ec1988e, using a local adapter to capture its replies. [Observed roles, focus and replies](evidence/confirmation.json)

| Dialog | Keyboard result |
| --- | --- |
| Session Confirmation in dark mode | Tab and Shift–Tab moved focus among the buttons and checkbox. Space changed its checked state three times. Enter on Dismiss Choice sent a remembered dismissal. |
| Session Confirmation in light mode | Confirm Choice started with focus. Enter sent one confirmation. |
| Remove Test Item? | Focus started on Keep Item. Escape sent one dismissal. The accessible tree contained just the two action buttons. |

The extension host saved the first dismissal. Asking again in the same session and after restarting the session returned the saved answer. Three requests produced one dialog. [Host results](proof.json)

The first preflight stopped while looking for the main source map inside the app archive. The successful check used the map from the reproducible build, verified the shipped main bundle and ran the shipped preload. All six observed processes stopped. The temporary browser profile and saved test choices were removed. [Initial preflight](evidence/initial-preflight.log) · [Successful run](evidence/run.json)

Physical keyboard operation, spoken VoiceOver output and native focus behavior still require the Mac check.
