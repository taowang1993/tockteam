# Saved-Menu Comparison Worker Adapter

The pure worker adapter now waits for parity before any comparison, reuses the prescribed nine-case dispatcher, and waits for each before-case and after-case acknowledgement. It serializes each harness row through the checkpoint validator's shared canonical encoder and waits for the final acknowledgement before returning transcript completion.

The final unchanged five-file suite passed **29/29**, including the validator's 15 regression checks. Current worker source is `450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a`; the shared codec is `37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5`. The adapter validates and captures its four configuration fields and three function ports before invoking them. Row checks enforce exact fields, tuple, button counts, zero runtime calls, finite observations, and expected native-call counts. Returned metadata uses copied canonical JSON.

Review found one private-tooling P2: bound generator functions could return an iterator that `await` treated as successful completion. A new focused check reproduced the missing refusal before the source fix. The worker now also rejects generator and async-generator function prototypes. The same tests passed afterward, including positive checks for bound ordinary and asynchronous functions.

The archive preserves six test executions, 98 proof files, and 18 original tool returns. Across those executions, 114 tests produced 106 passes and 8 expected failures; three executions demonstrate genuine failing behavior and none failed in fixture setup.

| Execution | Tests | Passed | Failed | Meaning |
| --- | ---: | ---: | ---: | --- |
| Cycle 01 Red | 1 | 0 | 1 | The initial adapter omitted parity |
| Cycle 01 Green | 1 | 1 | 0 | The unchanged parity check passed |
| Cycle 02 Red | 27 | 21 | 6 | Expanded checks exposed missing input and row validation |
| Cycle 02 Green | 27 | 27 | 0 | Strict worker and shared codec passed |
| Cycle 03 Red | 29 | 28 | 1 | The bound-generator refusal check reproduced the review finding |
| Cycle 03 Green | 29 | 29 | 0 | The function-prototype fix passed all checks |

The [independent review](review.md) applies simplification, security, and performance review with zero current findings and one historical P2 fixed. The [contract review](contract-review.md), [evidence manifest](evidence.json), [operation record](operations.json), and [checksums](SHA256SUMS) preserve the source and receipt bindings. The [portable verifier](verify-evidence.mjs) checks saved data without evaluating producer code.

The tests use synthetic rows and an in-memory client/server/writer. A 9-button transcript completes transport while remaining outside the fixed research assessment. Original thrown and rejected values, including falsey values, propagate without further case or progress work. The caller still owns client abort/drain, harness disposal, actual actor retirement, file authenticity, and fixture cleanup. `workerFinished` denotes transcript completion.

The collector and live worker composition remain open under `tockteam-qwzg.8.13.8.1.9.2.3.7`. No IPC worker, filesystem fixture, host-resource sample, benchmark clock, actual addon, native menu, or performance measurement was exercised here. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`, and the compatibility ledger remains `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. The 735.324 ms saved-menu pause and the full 37-group, 131-clause goal with exactly three exclusions and approved extras remain incomplete.
