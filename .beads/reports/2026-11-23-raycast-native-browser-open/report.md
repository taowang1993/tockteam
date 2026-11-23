# Native Browser Delivery and Legacy Open Callbacks

The installed TockLauncher build at `39ccba43` opened the Detail link and the legacy Open action in the Mac’s default browser. Both local pages returned HTTP 200. The extension recorded exactly the URL it received in the legacy `onOpen` callback. This completes tracker item `.8.9.1`, which covers current and legacy HTTP Open actions. [Request records](evidence/native-phases.json) · [Legacy callback](evidence/legacy-callback.json) · [Tracker decision](evidence/tracker-closure.json)

| Extension control | Observation |
| --- | --- |
| `Action.Open` | In the first Mac session, the browser requested the page and the launcher displayed the original URL from the callback. |
| `Detail.Metadata.Link` | In the follow-up, the browser requested the linked page first. The Detail row returned before the launcher opened the legacy action. |
| `OpenAction` | The browser requested the legacy page in both sessions. In the follow-up, the signed extension wrote the exact callback URL. A separate signed-worker test also displayed that URL after the open was acknowledged. |

Across the two Mac sessions, the receiver served four requests for three distinct controls. The earlier session timed out waiting for the legacy callback. The separate worker test verified that the legacy callback waited for acknowledgement and then updated the launcher. [First Mac check](evidence/first-native-check.json) · [Signed-worker check](evidence/signed-worker-check.json)

After both follow-up requests, the test server referenced an undefined `closedAt` during shutdown. The host exited with code 1 before it saved the final launcher screen or the app’s quit status. Its original records and the independent cleanup are preserved. The temporary app and profile were removed after their identities were verified. The signed source package was preserved. [Original terminal](evidence/original-terminal.json) · [Original adapter](evidence/original-adapter.json) · [Verified cleanup](evidence/cleanup.json)

The original recorder reproduced that exception. The corrected recorder timestamps the actual server closure. Three local tests passed for ordered delivery, cancellation, and timeout. [Original failure](evidence/original-observer-error.json) · [Regression tests](evidence/green-tests.log) · [Corrected recorder](verification/recovery/observer-fix/owned-http-open-followup-fixture.mjs)

The tracker now lists 18 unfinished items across 11 families. It counted 19 before this check. The wider action and Detail work remains open. [Remaining items](evidence/remaining-items.json)
