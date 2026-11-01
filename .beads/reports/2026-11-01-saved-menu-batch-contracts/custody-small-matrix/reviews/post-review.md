# Saved Menu Custody Small Matrix: Post-Review

Review date: 2026-11-01

## Bounded conclusion

**Confirmed findings: 0.** The saved evidence supports the three completed inert custody phases within the approved small scope. The success phase completed; the failure and hold phases retained their intended negative outcomes while completing actor retirement, lifecycle drain, checkpointing, and temporary-root cleanup. This is not acceptance of a large fixture, native addon, timing result, GUI/app behavior, product integration, or the broader work.

This was a saved-files-only review. I did not rerun a phase or test, query a process or resource, send a signal, or launch an application. The final external preflight and per-phase checks bind the corrected launch review hash; the earlier initial-preflight receipt is preserved as historical, and the proof owner points to the final preflight chunk.

## Actual phase receipts

| Phase | Preparation | Parent execution | Child terminal | Collector |
| --- | --- | --- | --- | --- |
| success | `c7768a`, exit 0 | `e38eda`, exit 0, complete | code 0 | `f534a4`, exit 0, evidence consistent |
| failure | `60f5cf`, exit 0 | `60fcb2`, exit 1, incomplete as expected | code 7 | `e43d49`, exit 0, evidence consistent |
| hold | `6acc4e`, exit 0 | `af65d2`, exit 1, watchdog fired | SIGTERM | `330f43`, exit 0, evidence consistent |

The bound invocation/result artifacts are: success owner `d479e6114469f02a7d2eb75fb32a9001ef6ee1eafecdff2f3262713ed7fbee83`, parent invocation `49141814ecbb49f6cc01ff776a36043b6cfb726a850e440d4a3be55a1bc3ed15`, result `46e76ab9f2e4379d0c58edf17bc8e627426ef329d07718fbb7d3041d52b23e68`; failure owner `769d4a41c19f5441a2ac6e54f82ab38be9790d18e19e04ee40c95afe47361260`, parent invocation `065648f631e8d6007468b143c69cc41a2f995e172f724a1981182a7672634dbe`, result `6c9cdb2aafd8215bd62610c5ae7c0f0b0212f3f08cdb0f3704075295946fbf82`; hold owner `2dc3f9678c68857dd89b08550d9c2e9a98f0f87c92140225a437610740ea3c40`, parent invocation `8a83b48f01a5c86dd153d2d6c0b7c4d1404ba179934b1b65671017cb72d2059e`, result `2464c116488e7ec68803ca1c05449ba146a7e41d2d0368ce33eff8b2aa43fb7b`.

All three parent reports record one launched and captured child root, a validated ready message, confirmed actor stop, completed lifecycle drain, no lifecycle abandonment, final inspection passed, and the phase temporary path absent. Each final actor state has zero eligible, remaining, unresolved, and unknown-group rows. No new SecurityAgent row was recorded. The hold phase’s SIGTERM was delivered through the retained actual child handle; no descendant was present to signal. The negative phases remain `complete: false`; the collector marks them as expected failures rather than promoting them to success.

Every phase has six ordered owner-bound checkpoints and one child-ready log. The collector verified the checkpoint sequence, owner digest, owner/root/frozen identities and modes, exact 11-file frozen set and byte hashes, runtime pin, result and log identities, exact root contents, and temporary-path absence. The prepared and parent commands use the pinned Node 24.20.0 runtime and the recorded minimal environment with `HOME` preserved. All six actual preparation/admission resource samples passed the unchanged floors: at least 4 GiB available, 512 MiB free, 8 GiB total, 4 GiB for a nonzero process constraint, no more than 2 GiB RSS, and at least 12 GiB disk free. Constrained memory was reported as zero/unknown. Across those samples, minimum available memory was 24,133,206,016 bytes, minimum free memory 1,521,844,224 bytes, total memory 68,719,476,736 bytes, maximum RSS 60,063,744 bytes, and minimum disk free space 495,309,094,912 bytes.

The hold parent report records the 2.5-second work watchdog, SIGTERM child termination, and approximately 165 ms actor-stop elapsed time, within the configured 16-second stop budget. Success and failure actor-stop elapsed times were approximately 44 ms and 32 ms. These are three small-run observations, not performance measurements. The 2-second lifecycle drain did not abandon in any phase.

## Receipt and source integrity

The root tool-origin record contains the original preparation, parent, and collector API return objects for all three phases. I matched the six preparation/parent raw result objects to their `executionChunks` in the saved phase envelopes, and the three raw phase `collector-exec-result.json` objects to the collector returns in the tool-origin record; all nine comparisons matched. The collector independently reports `requiresTrustedToolReceiptOrigin: true`, so its checksums are not treated as OS-execution authentication by themselves.

The final preflight chunk `19c61d` binds Node, the 14 program/source inputs, plan, and corrected review note. The proof owner records that chunk and the same review SHA. Per-phase external preflight/validation receipts and collector output agree on the exact source set, owner hashes, command templates, and runtime. The plan and phase artifacts retain `fullGoalComplete: false`, `launchApproved: false`, and native/large/performance flags false.

The saved parent reports set `actorEvidenceTruncated: true`: command projections are bounded to 96 characters while their full byte counts and hashes remain. I do not treat this as complete command-line evidence or a sandbox claim. Only one actual root child was observed per phase; no descendants were present to signal in these runs. The descendant cases in the earlier controlled suite are synthetic and do not replace an actual descendant scenario.

## Earlier controlled evidence, kept separate

The saved assessment suite passed 12/12 with pure synthetic records. The parent/protocol control suite passed 23/23 using fake process, census, signal, resource, clock, and progress boundaries, plus actual tiny creator-owned filesystem fixtures. Those results check the guards and negative paths; they are not the three actual child runs. The actual matrix is the three phase receipts above. No test suite was run for this post-review.

## Pins reviewed

| Artifact | SHA-256 |
| --- | --- |
| plan `work/saved-menu-custody-small-launch-plan.json` | `58f2ed45cad88a3277de4c7241b0d0e6c393904aafdadf36237d5c35787a2e18` |
| corrected prelaunch review `work/saved-menu-custody-small-launch-review.md` | `2aaaa3e4fc7ed47549f1e321261f5e5cd825359e8f0a70ab08f0f448eb7a0c74` |
| final external preflight receipt `work/saved-menu-custody-small-proof-01.noindex/external-preflight-exec-result.json` | `c76795b05a8c77aa897f77cc4156dba6d4199ededc44e84a2533084da6b42c2d` |
| proof owner `work/saved-menu-custody-small-proof-01.noindex/proof-owner.json` | `6c914c60f9908f39ed32bb523e7477edbd86f6260e95afc9f416e8983f9c047c` |
| matrix summary `work/saved-menu-custody-small-matrix-01.json` | `672c39c0482c81a3720ca6feb8fe524feea563cdaebf9afd0143cb442e847ed5` |
| raw tool-origin record `work/saved-menu-custody-small-tool-origin-01.json` | `d4aa3f68ad97183dbb14438e2636c3b9d53cc66f09707ab3531dc4e12a83caec` |
| preparer `work/saved-menu-snapshot-custody-prepare.mjs` | `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b` |
| assessment `work/saved-menu-snapshot-custody-assessment.mjs` | `c8149831f58e681ec2d4c9b5a1eb67902ae9bc15e7c949281788086b66b053bb` |
| collector `work/saved-menu-snapshot-custody-collect.mjs` | `6faafe2cc3854727b23eb90ee31c6357b02e87282deb3238b1cbb0c726c13201` |
| parent `work/saved-menu-snapshot-custody-supervisor.mjs` | `a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701` |
| child `work/saved-menu-snapshot-custody-child.mjs` | `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec` |
| runtime | Node 24.20.0, `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a` |
| actual collector outputs: success / failure / hold | `c0fb0f97625e39bb01f42de6e792fca4c74348db31834d28a830a924d5d5b8ab` / `1167e83a5d032070aa31ae311f086d8f0fcb179a41dca40024053d85ad074cf4` / `1bd0ee3faa13479906b8f9a71b935063e4274601a1ff4963a6fcda753e3b64e1` |
| collected summaries: success / failure / hold | `ad75031b2df893846f377e7f2892e6c7ac5718f89d9e2fcb4b4b6102932eca95` / `fb4dfe25e28a46854f46e2a6d818559826c19511c7fcebe574ae41174dcd292c` / `37808895626e28620df433ce898f651114e5c5e85c4624c7a4dcb644d7b4bb25` |

The remaining frozen-module hashes are recorded in the corrected prelaunch review and match the three owner manifests: custody helper `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41`; deadlines `edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21`; lifecycle `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb`; Promise observer `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d`; progress encoder `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`; progress writer `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`; resources `c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28`; supervision wrapper `0349fd200751b2724ba476d63a3016becf1ca4723293ece098448224e0e994bf`; system sampler `57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed`.

## Reference application and remaining limits

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. The implementation reuses the bounded custody, resource, lifecycle, and checkpoint modules; fixed command templates, exact source pins, no-follow identity checks, bounded records, and fail-closed cleanup make the small control path reviewable. The collector remains a read-only evidence join, not a runtime authority.

This evidence supports only these three inert control phases and the exact pinned setup. It does not establish descendant cleanup under a real descendant workload, general process isolation against same-UID concurrent writers, behavior in the desktop app, native-addon safety, large-fixture capacity, or any performance improvement. The broader acceptance flags remain false.
