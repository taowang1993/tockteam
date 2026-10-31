# Process Census Registration Fix

New child registration now invalidates any process listing started before that ownership existed. This fixes a confirmed cleanup race in `scripts/trusted-raycast-process.mjs`; repeat registration of the same child remains idempotent.

Confirmed findings: **one P2, fixed**. Independent final review found **zero remaining findings** in the three-file change and applied all three review references.

1. **P2 — A first cleanup could adopt a previous process lifetime.** A pending census could contain an earlier root and its escaped child. If a newly registered root reused that PID before the result arrived, cleanup could capture the old child and later signal it. The pure VM regression reproduced the actual helper selecting fake descendant `42001` for `SIGTERM`. Advancing the mutation generation exactly once on new registration makes that same regression pass without any numeric signal, preserves the earlier escaped child, and allows both actual fake handles to retire successfully. A second case verifies repeat registration keeps its current census and rejects a launch-mode mismatch.

| Verification | Result |
| --- | --- |
| Focused regression before the fix | 0 pass / 1 intended failure; actual fake foreign signal recorded |
| Same regression after the fix | 1/1 pass |
| Existing ownership selector | 2/2 outer checks; 17/17 ownership VM cases and 6/6 integration VM cases |
| TypeScript and whitespace | Both exit 0 |
| Input freeze | All 13 recorded source/tool rows match before/after |
| Independent final review | Zero remaining findings; all three references |

The exact commands and Parent-observed tool exit metadata are in `execution.json`. Every test invocation used staged Node and `--test-concurrency=4`. The helper executes inside an isolated VM with synthetic child-process imports, fake timers, fake `process.kill` and in-memory census rows. Only the first-party Node test runner and fixture processes are real. No fake or saved process ID reaches an OS query or signal API. The 13-row freeze covers the recorded VM sources and two tool files, not the full staged/dependency tree; no broader actor census is claimed.

Source commit: `0588a131`. This is a finite source/private-fixture result. The prior CPU build at product source `f71f447d` is historical and does not include this fix. No build, package, app, native module, installed application, provider, account, clipboard or user profile was changed by this slice.

Only child `.10.5.12.2.4` is closed by this evidence. The full **37 groups / 131 clauses / exactly three exclusions plus approved launcher controls** remain incomplete. Semantic ledger reconciliation, other legacy verification cleanup, native/GUI/fidelity/provider/installed/release/human acceptance and the **735.324 ms** saved-menu restoration pause remain open.
