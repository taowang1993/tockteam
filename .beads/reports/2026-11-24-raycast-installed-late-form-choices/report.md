# Late Dropdown Choices in the Installed Launcher

The signed Mac app delivered all three submissions through a normally installed test extension. The late-loading dropdown submitted an empty string before its options arrived, then French when they appeared. It kept the English edit when the extension inserted German at the top. The controlled dropdown stayed English throughout. [Callback values](proof.json)

Only the user edit triggered a change callback. The extension worker exited on **Back to Search**. The app quit normally. Both focus checks returned zero, all 221 observed processes stopped and the temporary app and profile were removed. [Final form](images/late-form-choice-defaults-final.png)

The installed run used build `a8a7f128`. Its launcher, preload, Main and public extension worker files matched the corresponding seven files in signed build `0a3fbf12`. The newer build also passed nine focused worker tests in commit `6718e87e`. Physical keyboard and spoken VoiceOver remain open.

The first attempt stopped before launch because the test expected a folder that a fresh profile had yet to create. The next attempt displayed French, then timed out comparing serialized fields in a fixed order. Reading the actual submissions established their values, and the final check compared each field by name. [Worker readback](evidence/callbacks.tap)
