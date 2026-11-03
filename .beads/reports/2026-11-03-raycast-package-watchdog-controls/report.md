# Package Watchdog Controls

The first-party metadata caller now runs under a pinned Node watchdog with an actual owned process handle, a fresh process group, a 180-second child deadline, a five-second output-drain deadline, and separate 32-KiB output limits. Acceptance requires a complete close with status zero, no signal, errors, kill attempts or incomplete output.

Six current lifecycle checks pass: ordinary output, nonzero exit, deadline cleanup with a descendant holding pipes, output overflow, a delayed startup notification, and a notification arriving after the drain interval. The delayed-notification regression failed before the fix and passed unchanged afterward. The watchdog records the actual child PID as soon as process creation returns and never signals a group after observed leader retirement. Historical implementations and failures are preserved.

The runtime environment guard keeps the five supplied variables exact. It additionally accepts only the exact observed value of `__CF_USER_TEXT_ENCODING`; it rejects `NODE_OPTIONS`, `NODE_PATH`, missing or altered required values, accessors and every other extra field. It validates a copy and never changes the process environment. The unchanged regression and an isolated runtime diagnostic pass.

The first launch packet stopped at its overly strict environment check before preflight parsing, caller creation or any census. Its original command, failure and proof that all eight output paths remained absent are retained. A separately reviewed corrected packet subsequently completed the metadata observation; that result has its own terminal binding and publication scope.

Root and independent reviews applied all three review references. A separate review clarification records the watchdog's platform limit: its timer begins after process creation returns and cannot promise to interrupt a blocked native spawn or kernel stall. The retained tool session provides actual terminal capture. This is a control for the reviewed first-party process graph; it makes no operating-system sandbox or escaped-descendant guarantee.

Task `tockteam-qwzg.10.5.12.11` remains preparation only. General package supervision, payload inventories, stage joins and seals, cost verification and static bundle inspection remain open. No package execution or whole-goal acceptance is granted by this checkpoint.
