# Saved Menu Comparison Collector Proof Inventory

## Scope And Method

Read-only, data-only inventory dated 2026-11-01. Examined only shallow membership, frozen.json, SHA256SUMS, EXTERNAL-SHA256SUMS, and the four named *-exec-result.json files in the six fixed roots below. No module imports/evaluation or test/verifier execution occurred. The six shallow memberships matched their frozen source lists plus the seven fixed evidence leaves; checksum tables named all source files and frozen.json. No older worker-IPC roots or preserved directories were inspected.

All roots record source head 38a078771a8940b945450782ab1c0a9cbf1322f2. There are 166 proof leaves total: 27+27+28+28+28+28; source counts are 20+20+21+21+21+21 (124 total). SHA256SUMS contains 21 entries for each primary root and 22 for each expanded root; EXTERNAL-SHA256SUMS contains one entry in each.

## Root Pins And Test Outcomes

| Fixed Root | Leaves / Sources / SHA Entries | Frozen Bytes / SHA-256 | Collector SUT SHA-256 | Primary Test SHA-256 | Boundary Test SHA-256 | Tests / Pass / Fail | Classification |
|---|---:|---|---|---|---|---:|---|
| saved-menu-comparison-collector-cycle-01-red.noindex | 27 / 20 / 21 | 18,119 / f4e33b32fbb07736bc4701771eaf2f0db22a8432f695463b2bf6448a9b9c515c | a37dde29de6332f7017f8da5ff7399844be2ac8f095dccafcf38ecd73ead09a3 | aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8 | — | 1 / 0 / 1 | Genuine primary RED: missing expected TypeError against baseline. |
| saved-menu-comparison-collector-cycle-01-green.noindex | 27 / 20 / 21 | 18,123 / feeb07b10a4eba6ddb448c35e3d910791278c5d6d17c1a2af0c4492fb969de7c | 8556776ccc60a3b3430678080af47707553e5bd4406fcba53badce8cfb505ad0 | aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8 | — | 1 / 1 / 0 | Minimal identity-guard change; same primary test GREEN. |
| saved-menu-comparison-collector-cycle-02-red.noindex | 28 / 21 / 22 | 19,113 / 045fe35920832ec88fb1e5e06df51e3d10310692c5f0fe1da6ca454ff2230995 | 8556776ccc60a3b3430678080af47707553e5bd4406fcba53badce8cfb505ad0 | aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8 | 4b4cb63fbcc98f107c407072d91419cbd94351c13a04d7615e19fff644378f41 | 13 / 1 / 12 | All 12 expanded-test failures were pre-SUT fixture stage-filter errors (after-case versus worker-after-case); not genuine collector REDs. |
| saved-menu-comparison-collector-cycle-02-red-02.noindex | 28 / 21 / 22 | 19,122 / 6e4eceaae03b369e411907872779825d8a55f3c6d50cb10e0b317bcc08fa99f6 | 8556776ccc60a3b3430678080af47707553e5bd4406fcba53badce8cfb505ad0 | aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8 | 8bdf8bae6d0d09e6930725eeeb5cde3a8ce22482b6108018ca286256918621ed | 13 / 5 / 8 | Mixed: 7 intended SUT failures and 1 pre-SUT canonical-fixture assertion failure; the pretty-printed bytes were already equal. |
| saved-menu-comparison-collector-cycle-02-red-03.noindex | 28 / 21 / 22 | 19,122 / 9f92d0cc068e800300fc2d6fabc166baa21d5df2995261e998b124ef19b91e0f | 8556776ccc60a3b3430678080af47707553e5bd4406fcba53badce8cfb505ad0 | aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8 | 545ebcb62d70acc840006b7ec85360ed04e9315c9ebbc42250d463908fc22b19 | 13 / 6 / 7 | Clean expanded RED: 7 behaviour failures, 0 fixture setup failures. |
| saved-menu-comparison-collector-cycle-02-green.noindex | 28 / 21 / 22 | 19,119 / 208befc6070b16e2bf6100915383a880751e744b673e0caf4eabfa8ff56b232a | af945e835bb9d6d3d287e97806a6ec16f9d6899880896940c8fe9c9b119edf6f | aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8 | 545ebcb62d70acc840006b7ec85360ed04e9315c9ebbc42250d463908fc22b19 | 13 / 13 / 0 | Strict expanded GREEN; primary and corrected boundary test hashes unchanged. |

Across recorded executions: 54 tests, 26 passed, 28 failed; 13 failures were fixture setup failures and 15 were behaviour failures (1 baseline primary + 7 mixed-root SUT failures + 7 clean expanded SUT failures). Two clean RED roots are the baseline primary and cycle-02-red-03; cycle-02-red-02 is mixed. Cycle-02-red is fixture-only failure history.

## Fixture Evidence

| Root | Planned / Created / Contract / Cleanup Events | Cleanup Bytes | Contract Quiescence Flags |
|---|---:|---:|---|
| cycle-01-red | 1 / 1 / 0 / 1 | 11,008 | No contract event recorded. |
| cycle-01-green | 1 / 1 / 1 / 1 | 11,010 | writer=true; transport=false; process=false; openDescriptors=0; pendingOperations=0; fullGoalComplete=false. |
| cycle-02-red | 13 / 13 / 1 / 13 | 143,104 | Same flags on the recorded contract event; 12 fixture setup failures. |
| cycle-02-red-02 | 13 / 13 / 5 / 13 | 143,143 | Same flags on all recorded contract events; 1 fixture setup failure. |
| cycle-02-red-03 | 13 / 13 / 6 / 13 | 143,144 | Same flags on all recorded contract events; 0 fixture setup failures. |
| cycle-02-green | 13 / 13 / 13 / 13 | 143,131 | Same flags on all recorded contract events; 0 fixture setup failures. |

All 54 planned fixtures were created and logged as removed; total reported cleanup bytes: 594,540. Every source-postflight-exec-result.json reported source identity rechecks matched, no worker IPC launch, no host-resource read, no performance measurement, and fullGoalComplete=false. At freeze time all six records also had worker-process, fixture-created, native-addon, host-resource, benchmark-clock, performance, requirement-audit, and full-goal flags false. These are portable test-fixture claims only; they establish no cleanup authority or original-source authentication.

## Original Execution Return Records

Values below are read from each saved return JSON as stored. Each entry gives exact filename, byte length, SHA-256, original chunk_id, and exit_code. Test totals are shown in the prior table; cancel, skip, and todo counts were zero in every root.

### Cycle 01 Red

- freeze-exec-result.json — 425 bytes; SHA 6f136edb5e8621db737ced219127e4b514c48d395c98e5cea5c13d1b6ad71860; chunk 520f12; exit 0.
- external-preflight-exec-result.json — 1,103 bytes; SHA 845b6abb220e123edc43dc41142680daa5d0bd7a9b4c1f72b302a372aab87cbb; chunk 4518e4; exit 0.
- exec-result.json — 2,577 bytes; SHA 18104b1fbe17edbcb487e142048161550b634cd31e3cdc091687a395e5e2586b; chunk 9dd9b7; exit 1.
- source-postflight-exec-result.json — 469 bytes; SHA beb84a09791f3e60c041c85dc1a65f0a1cd72ce444a6425c87f11b75944dfc55; chunk cef215; exit 0.

### Cycle 01 Green

- freeze-exec-result.json — 427 bytes; SHA 4098df48981529bf1662cdba95647266d1953de9a440ef394550202b379a38e7; chunk 739d53; exit 0.
- external-preflight-exec-result.json — 1,101 bytes; SHA e45a75578b1cc1bdb834496381e545e478400ab2dab14b2e7141f8be5e9533dc; chunk f37866; exit 0.
- exec-result.json — 1,691 bytes; SHA eb00d2656330e03c4d6f7e9eed84b49c7c7a5189258aa4cdb37a868f3097421f; chunk 9471d9; exit 0.
- source-postflight-exec-result.json — 470 bytes; SHA 3eed97c4d80f940af8aec08f2351fd75e4335b7d3544af41a57652cd13e7b774; chunk de0ec4; exit 0.

### Cycle 02 Red

- freeze-exec-result.json — 425 bytes; SHA a6095ff1b75c9412ece24cf5adbda411d39d61927de9e87bfb377f3fe67b18b4; chunk ac2392; exit 0.
- external-preflight-exec-result.json — 1,171 bytes; SHA fcb02f1736b7eda1432f30e35d7a4fd64ae8dc087292cd2afa4dc8140ea63450; chunk e9fad1; exit 0.
- exec-result.json — 32,442 bytes; SHA 570cb426d03916823ed68464a02bb308d51fa7b2af2f595cca76f14d6692049a; chunk 2ecaaa; exit 1.
- source-postflight-exec-result.json — 612 bytes; SHA e262f3eb0d8a393dc30a023233892bfc3ad6b7a4aee38ade265e60a20e1d89e1; chunk d43948; exit 0.

### Cycle 02 Red 02

- freeze-exec-result.json — 428 bytes; SHA 5c00fdab08a348bbac18ad26540f146b4e7e56c35830e2aaf6c0153aed124b75; chunk 85baaf; exit 0.
- external-preflight-exec-result.json — 1,169 bytes; SHA 1b9d7b681c438e0eb41c3d7398c3c894acb3355a471aab2545843a2369a3f7d5; chunk 688628; exit 0.
- exec-result.json — 35,130 bytes; SHA bbe7dc937ba267f87df8e1d6be2614013560ddc8c427566a8975febe5240eec2; chunk f07578; exit 1.
- source-postflight-exec-result.json — 653 bytes; SHA 71938e683a0f9bf7780cd41938ff6fdcae36d185b0c2c31339e30242efd58192; chunk 2af13a; exit 0.

### Cycle 02 Red 03

- freeze-exec-result.json — 428 bytes; SHA f75cebf29d9161c5d94241d82a66217e1600daa7b591e9d05d97eb90f1679380; chunk ed467a; exit 0.
- external-preflight-exec-result.json — 1,171 bytes; SHA 52d4b94828ef3a36bd300dea798296fa9a553c65f642819f6141040657e242db; chunk c74119; exit 0.
- exec-result.json — 33,782 bytes; SHA f4920dfe52ab2c201c7cb6b7d9feb8d225e19f5b40d96a021bc1886f3cc8bea4; chunk 71737e; exit 1.
- source-postflight-exec-result.json — 613 bytes; SHA 313b43187ea3508f26617025d830f5e4747bceef9f70ddd6fc8084a8b6d98ee9; chunk daf80a; exit 0.

### Cycle 02 Green

- freeze-exec-result.json — 427 bytes; SHA 5533c2239ca1ddd5d41501701305d38d1d161213d9ae0f30684f953bc7ddfe20; chunk 85616a; exit 0.
- external-preflight-exec-result.json — 1,171 bytes; SHA 7e3f70e886b8ecbf49909a478793e69ef76f79526e08c7ae64545e980f8734af; chunk 6f2820; exit 0.
- exec-result.json — 18,819 bytes; SHA b0e6c919a3ca31a1573535796a2859ac8f0d0349a235c3e7e4c2264ba9c414a8; chunk b14691; exit 0.
- source-postflight-exec-result.json — 563 bytes; SHA 8f683616f85aed55ed290c309fca4b60d0fdbc5617de099d4a8d682d28b7bb4d; chunk 569284; exit 0.
