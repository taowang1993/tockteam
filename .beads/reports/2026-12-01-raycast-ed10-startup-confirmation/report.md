# Confirmation During Extension Startup

The ed10e7fb packaged worker passed four startup confirmation cases with the current Manager and a simulated presenter.

- Primary returned true, invoked its callback once and saved the requested choice. Dismiss returned false, invoked its callback once and saved no choice. Both cases waited for the presenter to close before startup reached Ready.
- The Host deadline was advanced through the configured 60-second timer. In another run, the worker’s own timer sent cancellation after 60.003 seconds. Each timeout rejected startup, closed the presentation once, discarded a late answer and saved no choice.

All four worker groups retired and the private fixtures were removed. Live macOS dialog presentation, focus and human acceptance remain pending. [Observations](observations.json) · [Run Evidence](proof.json)
