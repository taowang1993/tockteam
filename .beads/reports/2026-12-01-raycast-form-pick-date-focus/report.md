# Form Focus After PickDate

Signed ca191eed reproduced a lost focus target after a Form’s PickDate callback settled. Disabling the original button and repainting the Form left focus on the page body. Escape reached the launcher after explicit refocus. The signed root handled all four synthetic composition cases for the Form and Action calendars. [Proof](proof.json)

The fix holds focus on the command while its Form action is pending. When the callback settles, focus returns to the matching enabled button in the same Form. If the action was removed, normal Form focus resumes. A later focus choice takes precedence. The rebuilt renderer returned focus to **Pick Proof Date**, and plain Escape returned to search. The worker delivered a full-day Form Date and a timed Action Date, including milliseconds. Leap-year month and year moves passed, and selecting an out-of-range day issued no callback. [Before and After](proof.json)

The regression failed before the change and passed afterward. All 143 related tests passed after restoring the private export’s workspace dependencies. TypeScript passed, and the final calendar test file passed all 14 checks. The browser runs used the signed worker and a simulated preload bridge. The maintained signed candidate still needs the focus fix packaged before the final macOS checks.

The fixture worker, browser groups, and temporary profiles were retired. The source export and duplicate bundle were removed after verifying all 3,225 Git files and six dependency symlinks. Native popovers, physical keys and final release acceptance remain open.
