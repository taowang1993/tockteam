# Prepared Mac Check Process Ownership

Six prepared routes passed the process ownership check on December 5. Each route spawned a detached test process, observed it and verified its retirement. This check exercised the process tracker that rejected the first December 4 iPad launch. [Verification](proof.json)

| Check | Verified Process Path |
| --- | --- |
| Mac Preferences and Search Fallback | The runner owns its app process from spawn through cleanup. Its other helper import serves separate calls. |
| Native Menu | The launcher and runner load the same process tracker through the existing import binding. |
| Running-App Command Link | The launcher and runner resolve the same tracker. |
| Closed-App Command Link | The worker tracks its URL helper. The app uses a separate process-tree observer. |
| Finder Selection and Reveal | One tracker owns the test app. |
| Selected Text and Paste | The launcher and separate receiver use the same tracker. |

The second signed iPad launch reached the form on Sidecar. It timed out at 8:27 p.m. Shanghai time with zero new steps. All 2,476 observed process identities retired, both default link handlers matched, and the temporary app, profile and runner scratch were removed. The earlier timed date, choices and accepted VoiceOver result carry forward. [Cleanup Evidence](proof.json)

Live Mac behavior and physical iPad keyboard focus remain to be verified. Eighteen tracker items are open.
