# Trusted Lifecycle Fixture Ownership

The lifecycle fixture now holds its registered leader until the TERM-ignoring descendant confirms readiness over IPC. Cleanup captures ownership before terminating the leader and proves retirement through the retained child handle. Final cleanup uses the same handle.

The termination-failure case injects its error through the actual child's SIGTERM method. It verifies the AggregateError cause, retained workspace, revoked input, busy refusal and successful retry. Retirement remains false after the failed cleanup and becomes true after retry.

The unchanged controlled VM evaluated the actual first test callback before and after the migration. RED recorded a numeric descendant probe and saved-group SIGKILL; GREEN recorded neither and checked the public retirement proof twice. This VM performed no OS process operation or generated-worker execution. Both original VM versions and the initial RED remain preserved in WORK; the included second VM adds the IPC-ready port used by the new fixture.

Final actual verification passed all four lifecycle tests with first-party Node processes, and TypeScript --noEmit exited 0. Both outer worker groups passed public retirement checks; stderr was empty. The readiness limit is 1.5 seconds. Review increased the fault-case outer limit from 10 to 15 seconds to cover bounded cleanup and retry; the first case remains at 10 seconds. Root and the independent reviewer applied all three review perspectives, with zero remaining findings.

This proves cleanup of captured descendants and the manager's custody/retry behavior. Unknown group-member adoption retains its refusal. Production APIs, application artifacts, native/UI/provider behavior and the complete compatibility goal are outside this finite fixture change.
