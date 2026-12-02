# Date Picker in a Disposable Mac Installation

The signed e52fc640 build used the production Mac app, preload and first-party extension worker. In **Actions**, the misspelling produced **No Matching Dates**, and **Cancel** returned focus to **Pick a Date** without changing the callback. Typing **tomorrow at 10am** produced the visible **10:00 AM** suggestion. Choosing it sent one timed result. The full check recorded four Form submissions and six date actions. [Screenshot at an Emulated Viewport](evidence/installed-action-10-am.png)

The app quit normally with no focused windows. All 179 observed processes retired. The temporary installation and its private profile were removed, and both default handlers matched throughout. The original signed app and earlier iPad test copy were preserved. The sealed package with a separate app identity can be reused to prepare the current iPad copy.

The prior timed iPad result carries forward. Physical iPad keyboard and native Calendar verification remain open. [Verification Details](installed-mac-proof.json)
