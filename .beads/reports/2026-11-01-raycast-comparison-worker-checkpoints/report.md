# Saved-Menu Comparison Worker Checkpoints

The pure validator now requires nine paired cases in the prescribed rotating order and a final worker checkpoint. It binds saved records to the captured worker identity, request sequence, request digest, checkpoint path, byte count, and digest through the existing progress server and encoder. Rows are copied and frozen, with bounded canonical JSON and native-call counts.

The expanded suite passed **15/15** against source `7d7d904bf936647939ad5cba3f110347fbe41a9a1e23cc63f4562e4abd97a2c7`. The same tests produced 2 passes and 13 expected failures against the deliberately incomplete prior implementation. Valid partial transcripts, false parent controls, and fixtures smaller than 64 buttons remain unevaluated. The existing research assessor and performance thresholds are unchanged.

Five saved test executions contain 33 tests: 18 passes and 15 failures. They include the initial fixture-encoding error, two genuine failing behavior checks, and two passing implementations. The first encoding error occurred before the validator and is preserved separately from genuine failing behavior evidence. The archive contains all 62 proof files and their 15 original tool returns.

| Execution | Tests | Passed | Failed | Meaning |
| --- | ---: | ---: | ---: | --- |
| Cycle 01 Red | 1 | 0 | 1 | Fixture encoding failed before the validator |
| Cycle 01 Red 02 | 1 | 0 | 1 | Missing before-case evidence was accepted |
| Cycle 01 Green | 1 | 1 | 0 | Pairing guard passed the unchanged focused check |
| Cycle 02 Red | 15 | 2 | 13 | Expanded boundary checks exposed the incomplete implementation |
| Cycle 02 Green | 15 | 15 | 0 | Strict validator passed unchanged boundary checks |

The [independent review](review.md) applies simplification, security, and performance review with zero current findings. The [contract review](contract-review.md) records the earlier design boundary. The [evidence manifest](evidence.json), [operation record](operations.json), and [checksums](SHA256SUMS) retain source and receipt bindings. The [portable verifier](verify-evidence.mjs) reads saved data only and checks exact archive membership and the five execution results.

This checkpoint covers pure data validation. The collector must still bind actual no-follow file reads and independently established actor retirement, fixture integrity, cleanup, and result persistence. The worker/dispatcher/collector composition remains open under `tockteam-qwzg.8.13.8.1.9.2.3.7`. No filesystem fixture, IPC worker, host-resource sample, benchmark clock, actual addon, native menu, or performance measurement was created by these tests.

Source HEAD at execution is `cf4fe3d8d1415ae799ee4997ddc93283288b0bea`. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the compatibility ledger remains `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. The 735.324 ms saved-menu pause and the full 37-group, 131-clause goal with exactly three exclusions and approved extras remain open.
