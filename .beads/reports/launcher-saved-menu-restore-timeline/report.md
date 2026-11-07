# Signed Saved Menu Restore Timeline

The longest measured event-loop gap was **462.41 ms**. Final validation and publication occupied **406.98 ms** of that same interval. The remaining 55.43 ms falls in the other rows below. The observer kept the actual two tick timestamps and intersected them with phase boundaries on the same clock. [Timeline Receipt](evidence/terminal.json)

| Phase | Time Inside the Longest Gap |
| --- | ---: |
| Before Restore | 0.00 ms |
| Discovery | 0.03 ms |
| Final Validation | 277.72 ms |
| Native Publication | 129.26 ms |
| Restore Continuation | 0.00 ms |
| Proof Teardown | 7.72 ms |
| After Teardown | 47.67 ms |

The full synchronous interval was 406.98 ms. The eight native checked-read calls took 118.86 ms, and native button updates took 122.24 ms within publication. The fixture resource check inside publication took 0.13 ms. The longest of 66 measured discovery slices was 23.33 ms. The garbage-collection observer reported 2 entries overlapping the longest gap. The After Teardown row measures elapsed time from close return to the next observer tick.

Outside the native calls, final validation spent 34.16 ms before the first batch, 31.48 ms between batches, and 93.22 ms from the last batch return to publication. The last interval is the largest of the three.

A separate staged Node check on the verified roster isolated the final catalog read for three rounds. The median time after the last native batch was 99.40 ms. The individual median spans were 43.89 ms for install snapshots, 31.92 ms for catalog namespace checks, 21.96 ms for file revisions, and 1.50 ms for selection and directory checks. These are staged Node measurements. [Post-Read Attribution](evidence/post-read.json)

The observer kept the proof’s same-continuation close. Teardown and the first tick after it therefore contribute to the benchmark window. Product startup still performs its full validation and publication before yielding. All 64 bundles passed the fresh file checks before the first button was published.

The run reused signed arm64 build 256f364d with an instrumented proof module and one fresh inert 64-menu roster. Its 64 placeholder wires matched the prior signed run, each button closed once, and the app and worker exited normally. It recorded zero focused proof windows, renderer errors or failed requests. All 15,403 protected files matched. The Desktop log recorded the previously observed handled TockTutor IPC rejection. [App Receipt](evidence/app.json) · [Supervisor Receipt](evidence/supervisor.json)

The deterministic test failed on the original observer because it lacked gap endpoints. It passed with the new observer and verified exact phase accounting, discovery-only overlap, and rejection of missing or reversed timestamps. This single signed trace identifies where the pause occurred. The next measurements should split install snapshots and namespace checks before changing their read order or freshness checks. [Deterministic Checks](evidence/verification.json)
