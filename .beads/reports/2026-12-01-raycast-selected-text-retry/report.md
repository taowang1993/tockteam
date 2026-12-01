# Retrying an Oversized Selected Text Read

An oversized selected-text reply could close the native helper for the rest of the launcher session. JSON escaping and quoting can put the reply over 64 KiB even when the source text fits. The helper now rejects the oversized read and keeps the captured field available for a smaller selection. The fix is in 8d526576. [Source Verification](evidence/source-checks.json)

The regression exercised the native writer with fixed Accessibility values. Before the fix the helper exited with code 3. Afterward it rejected two oversized replies and returned the exact-limit and smaller selections in the same process. All 212 related tests and TypeScript passed. Two universal helper builds matched. [Test Log](evidence/related-selection-tests.tap.gz)

An ad hoc signed Mac package passed strict signature and archive verification. The readback checked 3,896 files and identified one changed archive member, the selection helper. The first check stopped at the earlier process monitor’s handling of macOS UID -2. The retry reused the verified clone with the current monitor. Both process groups retired, and the verification copy and scratch directories were removed. [Signed Package](evidence/signed-package-verification.json) · [Process Results](evidence/package-processes.json)

The live selected-text and Paste checks, a selection-specific Accessibility denial, and normal release signing remain open.
