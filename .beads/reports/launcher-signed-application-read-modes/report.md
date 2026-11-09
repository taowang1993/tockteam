# Signed Application Lookups in No-View and Menu-Bar Commands

The private signed **d6464f4f** package supplied Node, the public SDK, the command runner and its runtime artifact. The first-party fixture used the current Host Manager and application reader with simulated system responses. Both commands awaited the application catalog before readiness. Both sent canonical HTTPS URLs for suitable and default lookups. An empty suitable list stayed empty and a missing default rejected. Application metadata and lookup URLs stayed out of public messages. [Verification](verification.json)

The no-view command used the captured frontmost app and received one simulated clipboard acknowledgement before retiring. The menu-bar command used a fresh self-excluding frontmost lookup and completed its accepted action after menu tracking closed. Closing the menu owner aborted a second pending lookup. Its late result produced no public frame.

The first no-view attempt timed out at readiness and retired. A standalone retry passed. The combined rerun passed all three TAP checks, with readiness in 56 ms for no-view and 61 ms for menu-bar after each child was spawned. All five observed command process groups and all three temporary parents retired. The seven checked package files matched before and after every attempt. [Fixture](run-signed-application-read-modes.test.ts)

The actual macOS application helper, installed app and external effects remain separate release checks.
