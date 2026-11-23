# Clicking an Installed Command While Composing Text

The installed Mac build `a8a7f128` opened **Ordinary Click Café 資料** from its normal search result. The check filled the required note, added the marked character 仮 to the search, then clicked **Open Command**. During composition, pointer movement and pointer down, the selected row and revision stayed fixed and the search provider received no calls. A normal query had first confirmed that the provider was observable. [Input and worker result](evidence/ordinary.json)

The click launched one extension process. The command received the note `Argument Note 42` and the user-initiated launch type. It confirmed that both fallback text and launch context were absent before displaying **Ordinary Command Inputs Received**. The marked search and note stayed out of launcher history and the search index. Back returned to search and the worker stopped. [Command screenshot](images/ordinary-installed-composing-click.png)

The original run returned to search and then hit a typo in the recorder as it built its result. The corrected run repeated the ordinary command and exited successfully. The temporary installation and profile were removed, all 189 observed processes stopped, and both focus checks recorded zero focused windows. [Cleanup](evidence/cleanup.json)

This adds direct installed evidence for ordinary command arguments and launch properties. Both clauses already had installed coverage, so the totals remain 109 of 131 desktop clauses and 103 of 131 installed clauses. Physical input and spoken VoiceOver remain open.
