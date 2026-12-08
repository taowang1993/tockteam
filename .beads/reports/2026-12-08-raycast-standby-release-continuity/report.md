# Mac and iPad Standby Comparison

The seven prepared Mac and iPad test bindings match their saved digests. They point to the signed 1bcea8cf standby build. I compared that build with local release candidate f0703077 and verified both ad hoc signatures.

The comparison covered 293,015 entries in each app bundle and all 3,896 archive members. The executable bytes preceding the code signature match. The three changed runtime assets each differ by one digit in the KaTeX version label, which moves from 0.18.7 to 0.18.9. The other changes are the updated archive integrity record and signing data. [File Readback](readback.json)

## Remaining Live Checks

| Prepared Check | Earlier Evidence | Remaining Observation |
| --- | --- | --- |
| iPad Date, Confirmation and Pickers | Nine recorded outcomes and the user-accepted VoiceOver result carry forward. | Calendar and Escape focus, confirmation return focus and picker key routing. |
| iPad Native Menu | Six accepted menu interactions carry forward. | Native key routing, returned focus, spoken labels and popup placement. Popup capture has its own approval. |
| Mac Preferences and Search Fallback | The recorded file, folder and app choices carry forward. | Both command-owned preferences dialogs, Cancel and focus return, and selecting the search fallback. |
| Actions Search on an Extended Display | The signed copy and binding are prepared. | Physical search and text composition, return focus and normal quit. |
| Mac Command Links | The closed-app and running-app procedures are prepared. | Closed-app delivery, cleanup and handler checks, followed by the separately approved running-app check. |
| Mac Finder Selection and Reveal | The owned file fixtures and procedure are prepared. | Finder selection and Reveal, including any Automation consent the run reports. |
| Mac Selected Text and Paste | Both owned receivers are prepared. | The test phrase and Paste in the test document. The selection check must pass before Paste. |

The prepared launch procedures and approval requirements still apply. All 13 live checks remain open, along with five other tracker items.
