# Installed Date Controls on the Signed Mac Candidate

The inactive dd113547 installation exercised the packaged Launcher, production Main and preload, and one first-party extension worker. The app recorded four Form callbacks and six Pick Date callbacks.

Escape from Form and Pick Date numeric controls closed Calendar, preserved the value and restored focus to the text field. A repeated Escape from the same press left each view open. A fresh Escape canceled the picker or returned to launcher search, as appropriate.

The misspelled expression showed No Matching Dates and left the callback count unchanged. Entering tomorrow at 10am produced the visible 10:00 AM row, passed a timed Date to the worker, and returned focus to Pick a Date. [Screenshot at an emulated viewport](evidence/action-timed-suggestion.png)

The first test runner refused its package before launch. After its package binding was corrected, the app quit normally with zero focused windows. All 173 observed processes retired, the installed copy and its private profile were removed, and both default link handlers matched. The signed source and staged iPad copy remain available. Physical keyboard, the native Calendar popover and normal release signing are pending. [Verification](proof.json)
