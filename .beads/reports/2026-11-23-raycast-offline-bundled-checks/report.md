# Two Offline Checks for Bundled Raycast Extensions

Two previously skipped tests passed on signed source bf68cb1b. Across the eligible source suite and all rechecks, **7,632 distinct tests passed, 11 were skipped and zero failures remain**. Three test files were held. [Combined results](proof.json)

| Extension | Verified behavior |
| --- | --- |
| Google Translate | The real packaged-source command reached its first ready state with an empty query and its worker exited. |
| Kaomoji Search | The List showed 64 entries, found Upside Down Lenny outside that initial list, saved preferences, and reopened as a 16-item Grid. Copy and paste used test callbacks. |

All four extension workers ran with outbound network access disabled and used private test data. The host verified process exit. The tests used the exact previously approved archives and checked 831 source, fixture and vendor files against the signed source before and after execution. [Passing tests](evidence/offline-workers.tap) · [Kaomoji results](evidence/kaomoji.json) · [Worker network settings](evidence/worker-network-policy.json)

In the first attempt, the same network sandbox covered the parent test process. macOS refused to start its process observer. Both tests reported cleanup failures. The outer monitor saw its seven processes exit, and the remaining test directories were removed separately. The corrected run applied the network restriction to the four extension workers. Both tests passed, all ten processes observed by that monitor exited, and its temporary folder was removed. [First attempt](evidence/first.tap) · [First cleanup](evidence/first-cleanup.json) · [Completed run](evidence/offline-workers-processes.json)

The normal installed run on this build, a live translation, and physical keyboard and VoiceOver checks remain open.
