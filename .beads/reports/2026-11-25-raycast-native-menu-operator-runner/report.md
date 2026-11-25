# Installed iPad Menu Check

The signed 0a3fbf12 runner now has a menu-only scene. Before it reports the test ready, the scene matches the AppKit status item to **OpenDisplay — iPad** and checks its bounds. It watches the original AppKit tracking callbacks and the test extension’s receipts. The session uses the existing owned-process quit and cleanup path.

File verification matched the signed bundle and the runner inputs. Five tests passed, including the signed SDK worker and rejection of a menu on the wrong display. The supervisor and a direct worker call both refused to start without a session approval. No approval or app copy was claimed.

Live placement, keyboard behavior, VoiceOver, popup contrast and capture, and normal shutdown still need observation. The six accepted October 29 interactions remain complete. The overall count is 15 items across 23 tracker records.
