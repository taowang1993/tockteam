# Saved-Menu Comparison Collector

The read-only collector now validates and copies its inputs before filesystem access, binds reads to the original private directory and file identities, verifies actual bytes and canonical encoding, and returns frozen observations through the existing transcript codec. It preserves the original read failure when a later directory check also fails.

The final unchanged primary and boundary suite passed **13/13**. Collector source is `af945e835bb9d6d3d287e97806a6ec16f9d6899880896940c8fe9c9b119edf6f`; primary test `aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8` and corrected boundary test `545ebcb62d70acc840006b7ec85360ed04e9315c9ebbc42250d463908fc22b19` were unchanged between the clean expanded failing run and the final passing run.

Each original seven-field file identity was captured by a no-follow read inside the parent writer wrapper before acknowledgement. The same-byte replacement check retires all controlled callbacks first, replaces only a known test file, records that test-owned mutation for cleanup, and confirms that the collector rejects the old file identity despite identical bytes and SHA-256. The collector itself has no write, inventory, cleanup, process, or actor authority.

| Execution | Tests | Passed | Failed | Classification |
| --- | ---: | ---: | ---: | --- |
| Cycle 01 Red | 1 | 0 | 1 | Genuine missing original-file identity refusal |
| Cycle 01 Green | 1 | 1 | 0 | Same primary check passes after the minimal identity guard |
| Cycle 02 Red | 13 | 1 | 12 | All 12 expanded failures are fixture setup errors |
| Cycle 02 Red 02 | 13 | 5 | 8 | Seven collector failures and one fixture setup error |
| Cycle 02 Red 03 | 13 | 6 | 7 | Clean expanded collector failures; no fixture errors |
| Cycle 02 Green | 13 | 13 | 0 | Strict collector passes the unchanged corrected tests |

The first expanded fixture filtered `after-case` while the actual saved stage was `worker-after-case`. After that fixture fix, one canonicality fixture still assumed that pretty-printed bytes differed from the existing encoder output. It now adds an explicit leading space. Both setup-error histories are preserved. The collector remained unchanged until the clean expanded failure was recorded. The [original unexecuted boundary draft](boundary-draft-01.test.mjs) is preserved separately.

There are 54 historical test results: 26 passes and 28 failures, comprising 13 fixture setup failures and 15 behavior failures across the recorded histories. Two complete failing executions have no fixture setup errors. These historical counts do not describe the final 13/13 suite. The [inventory](proof-inventory.md) records each original chunk, digest, classification, and fixture event.

An independent [strict review](review.md) applied simplification, security, and performance review with **zero current findings and zero product findings**. The [contract review](contract-review.md) and earlier [primary review](primary-review.md) preserve the narrower acceptance boundaries. Simultaneous reader/close and directory-guard failures are covered by source inspection; this collector suite does not inject that combination.

The read-only source audit joined all 24 original API returns to their saved bytes, checked all 166 proof leaves and current source identities, and confirmed that all 54 known test fixtures were absent after removal, totaling 594,540 bytes. The [operation record](operations.json) preserves that actual result and the exact audit program in numbered text parts. The compact [artifact manifest](evidence.json) and [checksum table](SHA256SUMS) bind all archive contents; original source and copy identities remain in each frozen proof record. Check the checksum table with `shasum -a 256 -c SHA256SUMS` from this report directory. This checks saved bytes without executing producer code or authenticating tool-receipt origin, present filesystem custody, or cleanup authority.

The fixtures use real checkpoint files and the real writer, nine synthetic rows, false parent controls, and controlled in-process transport. No actual worker IPC, child lifecycle, host resource or benchmark-clock sample, native addon, large fixture, menu, or performance measurement was exercised. The collector cannot authenticate when an arbitrary caller captured the supplied identities or whether separately supplied controls are true; the parent must establish those facts through independent lifecycle and cleanup evidence.

This is a finite collector checkpoint under `tockteam-qwzg.8.13.8.1.9.2.3.7`. Actual worker/parent integration remains open. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; ledger SHA-256 remains `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. The 735.324 ms saved-menu pause and full 37-group, 131-clause goal with exactly three exclusions and approved extras remain incomplete.
