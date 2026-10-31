# Saved-menu Custody Controls Final Review

Review date: 2026-11-01

## Scope and evidence

This review covers the exact frozen control suite at `work/saved-menu-custody-controls-coverage-01.noindex` (manifest SHA-256 `e8bf4db7fec89ac287e4076c1c0c806d9c82c80829a86d1abd5028b842c7e376`). Its recorded run is 21/21 passing (13 parent-boundary cases and 8 pure child-protocol cases); `exec-result.json` SHA-256 is `e94fa07e6e5169a74abfee471f750eb2a375e86384534931e3cc231bdf73886d`. I reviewed saved sources and receipts only; I did not rerun anything.

Key pins: parent supervisor `516c972685dc3ab1b658733a5058ab59589b84398c65d39c571402117fce47e4`; child protocol `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec`; custody helper `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41`; lifecycle `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb`; parent fixture `42b0fe6226e61da9877e6d916069d230047988ac92156d706db4967067b1a48a`; terminal-boundaries test `a2c6bfa05d9fc7e0d0823490d643bf3b2ad99cf56f1af61942932da499998c18`; cleanup-budget test `d994586a3f0754881efb2612b4e54b337958b52cd1b776774b324cb45385d15d`.

I applied the Code Simplification, Security and Hardening, and Performance Optimization review references. The review focused on single-owner cleanup, bounded failure evidence, bounded census work, and keeping completion claims tied to terminal evidence.

## Current confirmed findings

1. **[P2] Result-save failure can still print `complete: true`.** In `saved-menu-snapshot-custody-supervisor.mjs:361`, `complete` is computed before saving the terminal report. If `writeFileSync` or the following `assertOwner()` fails at lines 387–388, the catch adds a `result-save` fault and sets `process.exitCode = 1`, but the stdout summary at line 389 still emits the earlier `complete` value. A caller that treats the completion field as authoritative can see `complete: true` with `faults: 1`, despite a missing or insufficiently verified result file. Keep the status false on either save-path failure and cover the write and post-write custody-check failures with a controlled fixture. **Current finding count: 1.**

## Previously confirmed control gaps, fixed in this frozen source

- **[P2, resolved] Late lifecycle settlement could remove a temporary root after the terminal report.** The saved cycle-04 RED (`exec-result.json` SHA-256 `63c41a70c26382e612eba372a174151272d53dca58a3f24487a135cfa3e4be6b`) failed because the late fake IPC callback was followed by unexpected temporary-root removal. The GREEN (`d00d1cae9d5efba77544fc65838b0ac53c5bf950890dfcd035d0a62d54070678`) passes. Current `removeTemporary` rejects removal once `lifecycleAbandoned` is set (`saved-menu-snapshot-custody-supervisor.mjs:246–259`), and the terminal-boundaries test checks the root remains present after late settlement.
- **[P2, resolved] Oversized actor evidence could prevent writing the bounded terminal report.** The same cycle-04 RED failed when serialization exceeded 512 KiB. The GREEN passes with row projections, counts/digests and truncation markers, a shared character/node budget for error details, and a final size fallback (`saved-menu-snapshot-custody-supervisor.mjs:31–59, 362–388`). The test verifies the 120-row count/digest, bounded selected rows, `complete: false`, and a saved report no larger than 512 KiB.
- **[P2, resolved] Cleanup census work did not share one deadline.** Cycle-05 RED (`exec-result.json` SHA-256 `3641486d263269eb8ff13e1c5443b0bf136a2e24ba478b29b0c7ddcf1ae00b0f`) reports 22 cleanup-only fake census calls against a limit of five. GREEN (`0ecb1caf64b7278e4365c29358daecd206ce873f0cb254df5c09d22e348f771a`) passes the bound. The current source applies one 16-second actor-stop budget to cleanup and final censuses (`saved-menu-snapshot-custody-supervisor.mjs:162–170, 192–218`); the test asserts at most five cleanup censuses and a 16,000 ms synthetic elapsed budget. This is fake-clock control evidence, not a real wall-clock timing measurement.

## Remaining evidence limits

The 21 tests use injected fake process, census, signal, resource, clock, and progress ports; the fixture uses only small creator-owned filesystem roots. The saved run marks `actualChildLaunched`, `actualOsProcessQuery`, `actualOsSignal`, `actualHostResourcesRead`, and `nativeAddonLoaded` false. It therefore verifies these controlled boundaries, not actual child custody, real `ps` behavior, OS signal delivery, SecurityAgent monitoring, or the complete parent/preparer sequence. The result-save finding remains open, and this review does not grant launch approval or claim native, large-fixture, performance, application, or goal acceptance.
