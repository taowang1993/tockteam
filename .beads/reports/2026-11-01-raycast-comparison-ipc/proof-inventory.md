# Saved Menu Comparison IPC Proof Inventory

## Scope And Limits

Read-only data inventory dated 2026-11-01. Read shallow membership and only frozen.json, SHA256SUMS, EXTERNAL-SHA256SUMS, and the four saved execution-return JSON files in the four fixed roots. Membership and checksum-name sets matched frozen source lists. No module/test/freezer/verifier/child/IPC/native/resource/clock/GUI/PID execution or query occurred. No old failed IPC roots or preserved directories were entered. Current head supplied by Root: 129b25c653194e49764945a3d9bd04fe7e35a0b2. Total membership: 92 proof leaves and 16 original execution returns. SHA256SUMS entries: 9, 9, 25, 25; one EXTERNAL-SHA256SUMS entry per root.

The two release-guard roots are controlled injected actor/filesystem/process ports, with no actual IPC, actual comparison child, or actual fixture creation. The two later roots record actual first-party Node IPC. These are test-history facts, not product findings.

## Root And Source Pins

All roots freeze source head 129b25c653194e49764945a3d9bd04fe7e35a0b2, Node SHA 9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a, ledger SHA 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257, and external saved-state helper SHA 0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0. Frozen invocation used --test --test-concurrency=4 with one root-local test selector. Freeze returns report testsInvoked=false and fullGoalComplete=false.

| Root | Leaves / Sources | Frozen Bytes / SHA-256 | IPC Fixture Helper | Child | Test | Freezer | Review / Contract |
|---|---:|---|---|---|---|---|---|
| saved-menu-comparison-ipc-release-cycle-01-red.noindex | 15 / 8 | 8,898 / a6ede451837901bd0c7151e91534bf2a23a344d4857da59cb456e84a8e913088 | 14,966 / 6368d6b5b9113086dbdfd6c3de03aedf8961d1e1e251398c4431f5d183c91f6b | — | 5,927 / f32b8b984bd7423378997f1d78e24450bec31f7ad332dfbb1ddfd2c28766bc88 | 9,111 / 8c700aadbf52bc0d4cbcdd987c68220cf45f4e401e771f1943f4e3bb03addc76 | review 4,371 / ee25a9e9281c03fa5b5ba8da288a4dc23822d3dabec470937dbb3a8bad7bf944 |
| saved-menu-comparison-ipc-release-cycle-01-green.noindex | 15 / 8 | 8,902 / 52fc731087dc35dd9cd5c3d26f30ed4cf1f76c1a996b7a9f7abc1d87044fd808 | 14,995 / 4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6 | — | same f32b8b… | same 8c700a… | same ee25a9… |
| saved-menu-comparison-ipc-cycle-01-red.noindex | 31 / 24 | 21,167 / fbe2ae6834ab8c1c6f86043ff28da17b32643e630cf4aa55ba3f18371f7b4ea3 | 14,995 / 4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6 | 7,103 / b8a5f1782bb11be44f6f4186edbf2d3557a15888743ee2c1ff1b1c44c67efa53 | 4,778 / 88846eaef174f09251ca5f7f0a4dbfd9c09b263b3d56c6ba8eb3b267c12d92a0 | 10,814 / 1210803bae14f672f488280a5b1a56fc12aefa2ae25c50b3d6389a7c15bd3c3a | review 4,913 / f4a379e6072f44ffe98d3fe15741242b973bd363fc2c10ac7757eadbedd702d5; contract 6,247 / 664b2436d47295aa3c2272f4b24ed635f3e678a84f8d9f078da491d3d3a71f00 |
| saved-menu-comparison-ipc-cycle-01-green.noindex | 31 / 24 | 21,183 / ff264a924c0a780d7e0968932801e7b0738c303fcceb44df9ebaaa6f1ec3f4b3 | same 4400a1… | 7,658 / 7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d | same 88846e… | 10,812 / 64d4db79ffbe1c4c301ed047bec81a0c492895e466771156983398dc695a93f8 | review 6,075 / 1fe604e007d5d9ceb3caa560cad72327c776f4fb2d3c45a1f0a451996ec48356; contract 6,650 / c457e196d25af8a8f75c49f5cead013977480ebc0cf8635fdaf66fcadc7c0447 |

The actual red/green roots pin common comparison worker SHA 450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a and checkpoint codec SHA 37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5. The release helper changed from 6368d6… to 4400a1… while its release-guard test/freezer/review pins stayed the same; the generic child b8a5f1… was replaced by comparison child 7a4c9e… while the primary test hash stayed 88846e…. Frozen-time flags are false; actual child/fixture claims below come from later execution and postflight records.

## Test History And Fixture Claims

| Root | Original Test Chunk / Exit | Tests / Pass / Fail (cancel/skip/todo) | Classification And Stored Cleanup Facts |
|---|---|---:|---|
| release red | 152b08 / 1 | 1 / 0 / 1 (0/0/0) | Controlled remembered-startup-fault RED; source postflight says 0 fixture setup failures, no native comparison child, no actual IPC, and no actual filesystem fixture. |
| release green | 0a28a4 / 0 | 1 / 1 / 0 (0/0/0) | Same controlled test GREEN; no actual IPC/child/filesystem fixture. |
| actual red | 30c052 / 1 | 1 / 0 / 1 (0/0/0) | Genuine IPC integration RED: generic two-checkpoint child produced 2 ACK callbacks; comparison test expected the 19-checkpoint worker adapter. Postflight: actual IPC and child closure true, forced signals 0, 2 callbacks retired, listeners removed, temporary root absent, fixture absent (1,207 bytes removed); comparison adapter not invoked and nine rows not collected. |
| actual green | 5238d3 / 0 | 1 / 1 / 0 (0/0/0) | Tiny comparison IPC GREEN: actual IPC and child closure true, forced signals 0, 19 ACK callbacks retired, listeners removed, temporary root absent, fixture absent (11,046 bytes removed); worker adapter invoked and nine rows collected. |

Across histories: 4 tests, 2 pass, 2 fail, 0 fixture setup errors, 2 genuine RED histories. The controlled release RED and generic-child actual IPC RED are test-integration history, not product findings. Actual checkpoint-fixture removals sum to 12,253 bytes (1,207 + 11,046); both actual-run temporary directories were also reported absent. Saved actual actor IDs were 81979/81978 and 82284/82283; postflight reports their child closures. They are listed from saved evidence only and were not queried. The 40000/40001 values in the controlled-port phase are synthetic test data, not launched actor IDs.

The actual green execution exercised a tiny nine-button path with all seven controls false. Its worker row/timing/native fields are serialized format data, not rows produced by the full comparison harness or native performance measurements. Both actual postflights say hostResourcesRead=false, performanceMeasured=false, and fullGoalComplete=false. Neither the release nor actual data authenticates original source origin/current custody or establishes general cleanup authority. File/fixture removal is only what these fixed saved records report; this inventory grants no removal permission.

## Original Execution Return Records

Each line gives exact saved return filename, byte count, SHA-256, original chunk_id, and exit_code. External preflight and source postflight returned exit 0 in every root. Source counts and frozen byte/hash values in freeze returns match the records above.

### Release Red

- freeze-exec-result.json — 425 bytes; 2cd670a6f0ca309a29afcc4b263137f6b911f83696cba99cac99800851910ccb; chunk 0ce46f; exit 0.
- external-preflight-exec-result.json — 601 bytes; c5706f356b04915f93d97d532748a0b551ea27b218745f5aba1f7552fd2bf623; chunk bd60e8; exit 0.
- exec-result.json — 1,229 bytes; 857760299f162cc22a35763910461c33d9015732ac907fcf857951d963c7a648; chunk 152b08; exit 1.
- source-postflight-exec-result.json — 484 bytes; e065f0f112d991fe67e9be788d416791ace3154e2177c82c5ab15d9a474dcbd8; chunk a54d66; exit 0.

### Release Green

- freeze-exec-result.json — 425 bytes; c4dd2f39d93bebdf7922eee9ed9e493794acf2906dabdc9cd73f06c1a6274f53; chunk 46e81e; exit 0.
- external-preflight-exec-result.json — 601 bytes; 07ede6d5db54b37d89f0061b2c1c9acd6aee34887a829df6be0f0d5c4e7d3487; chunk 3e3c22; exit 0.
- exec-result.json — 337 bytes; 687412e6cea0989b334b597c8a5c302791c6fab4044c553194f748cb2792d0cf; chunk 0a28a4; exit 0.
- source-postflight-exec-result.json — 497 bytes; 80ff955b007ac2724257fec63f5c72e31bc72929b65df62733a254a675e87b6e; chunk fe9494; exit 0.

### Actual IPC Red

- freeze-exec-result.json — 419 bytes; 3b4d04c2c85fe153ef616af5ca3ae038f5480bfd58b8cdacccd56b3982f9f75e; chunk 1d04c2; exit 0.
- external-preflight-exec-result.json — 1,260 bytes; 1e97b7b6c88d662ad1b25100c6aa3410c7c4205e71f5892387103b4c7ccc8cf7; chunk 078bec; exit 0.
- exec-result.json — 3,487 bytes; 4f9ca41efdd29f243a576befe06f108313a6e6902fa0f31a32ec9a12a50dd147; chunk 30c052; exit 1.
- source-postflight-exec-result.json — 668 bytes; d8b9d42b1becfb5228a97779cfe0f8983475f15c068ad64c57534586bc8cebf6; chunk 2b6a5a; exit 0.

### Actual IPC Green

- freeze-exec-result.json — 421 bytes; 174c99832402d45765a66f13cd1b1e21483bcf07a09d06e36f567c019c048be4; chunk 178da6; exit 0.
- external-preflight-exec-result.json — 1,266 bytes; 5cd43c047c59c651e0b39d5fc4dd39ad2932c3ca343e3ed9352f924b198632fe; chunk d47583; exit 0.
- exec-result.json — 2,511 bytes; 35a066345fb3c0a4562d6e07b56d1f5577191b8d3a9d2a48cb5e8663f6bc0f64; chunk 5238d3; exit 0.
- source-postflight-exec-result.json — 687 bytes; eab3e42fb75fd427d0ca015e2057c51b923bffc1a12bbe483b623f044f153ad0; chunk 0e3658; exit 0.
