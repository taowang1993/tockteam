# Bulk Setup Policy: Access Modes and Source Design

The existing private adapter accepted both setup access modes in a new bounded check: a writer opened with wx and a reader opened with O_RDONLY|O_NOFOLLOW|O_NONBLOCK. The actual tool terminal exited0. One8,192-byte file was written/read correctly; both descriptor lifetimes closed, the file and root were removed, and all four sampled resource rows passed. No compilation occurred.

These are the actual Node open requests; no separate F_GETFL readback is claimed. Command acceptance does not prove cache behavior, memory reduction or performance gain. The original O_RDWR result remains a separate earlier result.

## Source Design

Root and independent reviews applied simplification, security/hardening and performance perspectives. Confirmed material findings in the concrete design:0. Five earlier design prerequisites are addressed in the specification; their implementation still needs tests. The current permission covers writing a new private witness and focused test source only.

The plan uses existing descriptor/creator tracking, sets policy before bulk writes and reads, closes a newly opened but unreturned descriptor when the setter fails, preserves the caller's close authority for borrowed descriptors, and keeps policy observations separate from mutation/receipt authority. Promise-observer errors cannot serve as pre-I/O refusals; known bulk promise paths are rejected before native operations.

The original mechanical audit incorrectly classified the recipe's no-encoding readFileSync calls as bypassing openSync. Node24.20's Buffer route uses the patched openSync/readSync/closeSync methods. The explicit source-resolution record preserves that correction; encoded UTF-8 and hidden promise routes remain distinct exclusions. The pinned recipe creates130 giant Buffer writes, each16,609,628 bytes. Mode0600 and nlink1 must still be checked at the policy call.

Full-owner integration requires a separately admitted exact source/call graph. It is not approved by the prototype design. The original witness, recipe, owner, reader, hash module and product source were not changed.

## Current Boundary

The first focused prototype test source is written but has not run. It will first exercise the original witness, then the smallest private implementation; physical test fixtures need a separate reviewed scope. No actual policy or large setup/comparison follows from the source decision.

The full64-menu performance comparison, historical735.324ms Node gap, broader native/installed/provider/human acceptance and full37-group/131-clause objective remain unfinished. Original failed attempts stay failed; no old actor or profile was queried or replayed.

## Exact Evidence

- Access-mode result:2782B/SHA9bec21b14a3e7dd5aae0c4b5e5ed1d65c7746f1e45ca707265c114ac95178aef.
- Actual terminal:2140B/SHA04e78bc8c302a25dca7061c0b1866ca9dbe990557468533a60771ee55947acb1.
- Root admission:1645B/SHA58f7918a4f5510ff11ab03286187b054fe4c6a65fed4fabf29581a94872b2a2e.
- Private-source design review:4605B/SHAabdfafaf5ca2804287af4f26d6a8d44ef3f2671a776ed67691241b502b710d83.
- Prototype test source:7274B/SHA8e9c2ec0085236997c1629e6f09f532dfae3a085de07a5fc659381d316b4efc2.
