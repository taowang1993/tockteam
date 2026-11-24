# TockLauncher Async Wait Audit

All 28 waits identified in the October audit now have a recorded outcome. Each entry names the original source line, the operation that had to finish, and the run that observed it. [Wait inventory](evidence/wait-inventory.json)

| Original Test | Waits | Observed Result |
| --- | ---: | --- |
| Open and related actions | 10 | All ten action modes ran through the public SDK. Rejections, retries, callback errors, navigation and subsequent actions produced the expected results. |
| Open With | 5 | Loading held the lookup open. A refused legacy choice, successful retry and throwing callback each added one result to the previous history. |
| FilePicker | 1 | Cancel kept the field empty. The next request accepted two test filenames, including Unicode and a literal backslash. |
| Command metadata | 1 | Each of 16 installed command runs showed its startup subtitle before it was ready and completed. |
| Common shortcuts | 1 | The accepted 17-shortcut preview recorded 20 callbacks and 39 terminal results. The later installed run displayed all 17 definitions and invoked Record Copy. |
| Settings | 10 | The running host returned the saved preferences for four settings panels and Can I Use, including the language revision conflict and retry. |

Across twelve hidden component runs, the test checked 71 individual transitions and 46 callbacks. All 95 processes observed in those runs exited. Two early drivers chose the wrong control. Their 17 observed processes also exited. The grouped command projected More and Older as static sections with five actions, as its original fixture specifies. The file and application providers used test replies. The real Finder Put Back check has its own record. [Component cases and receipts](evidence/cases.json)

Open With had been counting all outcomes since the command opened. Three earlier outcomes already existed before the first opening request finished. The corrected test preserved that history and observed results four, five and eight for the three opening requests. The regression timed out before the fix and passed afterward. Nineteen focused tests passed. [Open With correction](evidence/open-with-source.json) · [Regression before](evidence/open-with-before.log) · [Regression after](evidence/open-with-after.log)

The original keyboard test timed out after ⌘K opened Actions. The menu showed zero callbacks. The corrected test pressed Return on Run Current, then exercised the legacy action, push, return, callback error and recovery using the keyboard. Its style check initially lacked the original theme sheets. With all six sheets from the signed package, the destructive action measured 4.77:1 before and after recovery. Both successful sessions quit normally. [Keyboard correction and run records](evidence/keyboard-source.json) · [Measured colors](evidence/keyboard-theme-fixed-result.json)

The component runs used the public extension API and worker from signed revision a8a7f128. The package comparison with 0a3fbf12 found seven changed build files across the bundled trusted workers and the notices inventory. The public SDK, user-extension worker and launcher renderer matched. Physical keyboard and VoiceOver acceptance, macOS effects and overall release acceptance remain tracked separately. [Package comparison and input hashes](evidence/wait-inventory.json)
