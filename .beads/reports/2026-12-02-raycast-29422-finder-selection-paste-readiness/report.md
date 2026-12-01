# Finder, Selected Text and Paste Readiness

Both file preflights passed on signed build 29422c83. Finder verified the signed helper, three samples and two invalid launch requests. Selected Text and Paste verified both test receivers and three packaged native files. Nine permission and observation tests, five approval and receiver-reservation tests, and four launch refusals passed.

The Finder supervisor refused its first invocation before the worker started because the Node path differed from its pinned path. The retry used the pinned executable.

The existing runner still records an exact selected-text Accessibility refusal and stops there. The live checks for Finder selection, Reveal, Automation, selected text, Paste and actual Accessibility denial remain open. Both preflights completed without installing or launching a test copy. All 21 observed processes retired, and both temporary directories were removed. [Verification](proof.json)
