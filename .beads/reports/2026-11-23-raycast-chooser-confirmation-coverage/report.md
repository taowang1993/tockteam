# Installed Open With and Confirmation Coverage

The compatibility ledger now links three clauses to observations from signed Mac installations. The original checks ran on November 17, 18 and 21. This review verified the recorded request IDs, replies, file deliveries and cleanup.

| Clause | What the Mac checks established |
| --- | --- |
| 44 · Current and legacy Open With | Both choosers offered the test viewer and opened the same 73-byte document. The viewer received it twice. |
| 46 · Application selection and acknowledgement | Each lookup returned the selected application path. Both accepted opens completed in the originating extension session. |
| 71 · Confirmation and cancellation | Two dismissals returned false in the original command. In a second session two confirmations returned true, and both extension actions completed. |

The Open With records come from signed source `dd16a820`. Both apps exited normally. The outer monitor timed out during cleanup, and a separate recovery verified removal of the app copy and its file association. Search, paging, retry and Back in the application chooser still lack attached desktop observations. [Open With records](evidence/open-with.json)

The confirmation runs used private installed copies of `b44a69e9` and `9cd4a801`. The confirmation windows were nonmodal and unfocused. The checks observed the Boolean replies and extension session state. Physical keyboard use, spoken VoiceOver, and native focus remain open. [Dismiss records](evidence/dismiss.json) · [Confirm records](evidence/confirm.json)

Of the 131 clauses, 94 now have at least one desktop observation and 88 have at least one installed observation. Each record retains the version and behavior actually tested. There are still 18 unfinished tracker items across 11 families. [Coverage review](proof.json)
