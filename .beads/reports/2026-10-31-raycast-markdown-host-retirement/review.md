# Markdown Host Retirement Review

**Confirmed blockers: 0.** Applied all three review references: simplification, security/hardening, and performance. This was a read-only review; I ran no tests or typecheck and made no repository changes.

The current test SHA is `eb2f09cf1e98e3437c1bf6e0050c479d844fa5db67c5ff8905c7965913b9905a`; the baseline file SHA is `a29fafd74751f0d324553193cea7aa76c623c9ef0b4941b56fcf85e31eaf5df1`. The baseline-to-current diff is exactly two line edits in the standalone Host test: create `observeSpawnedChildren(t)` before any child spawn, then replace the `process.kill(-pid, 0)` assertion with `processes.capture(pid).assertRetired({ group: true })` after `await manager.close()`.

The observer patches `child_process.spawn` for the active test context and syncs builtin ESM exports. It retains the actual `ChildProcess` object at spawn, records its actual `close` event, rejects missing or duplicate PID matches, and returns a read-only receipt. `assertRetired` checks that close record plus `hasOwnedChildRetired` for that exact child and requested group proof; it does not stop the child or query or signal a saved numeric group. The check runs before the temporary root is removed. The observer restores its spawn patch in the test-context after hook.

The saved preservation receipt reports the original three test names and all 19 template literals unchanged, only the prescribed edits, one old numeric probe removed, and all 11 frozen pins. The focused saved TAP receipt reports 6/6 passing across the observer and Markdown-table selectors, including six closed command roots. I did not rerun them. The noEmit log is zero bytes; the parent reports exit 0, but that empty log does not encode an exit status.

No functional assertion or source template changed. The check still proves group retirement through the retained handle’s close event and shared ownership receipt, without adding an assertion-side cleanup path or a new OS probe.
