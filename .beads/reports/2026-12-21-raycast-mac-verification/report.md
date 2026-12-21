# TockLauncher Mac Verification

December 21, 2026 · Source `c94d30f9` · [Notification Screenshots](../2026-12-21-raycast-notification-focus/index.html) · [Results](results.json) · [Offline Verifier](verify.py)

**8,143 tests passed across 1,106 test files.** Two independent Mac builds produced the same 260,296 staged entries. All 27 installation records refer to an older build, so release approval remains open.

## Confirmed Findings

Four product findings were fixed and verified during this work.

1. **Medium · Keyboard users lost their place after a notification action.** In `src/user-raycast-toast-renderer.ts`, disabling the active button moved focus to the document. Commit `c94d30f9` keeps focus inside the notification while a reply is pending and respects a later Tab. Both themes passed the [before-and-after check](../2026-12-21-raycast-notification-focus/report.md), including 128 repeated browser cycles.
2. **Medium · Staged commands referred to the build machine.** Commands could look for dependencies in the original checkout after relocation. Commit `ad21d4ee` updated `scripts/stage-package-dependencies.mjs` and `scripts/stage-dsh.mjs` to use local paths and omit machine-specific pnpm state. Both new stages passed relocation checks for all 251 commands and 1,506 module paths.
3. **Medium · Shipped notices described the wrong set of extensions.** `THIRD_PARTY_NOTICES.md` called Google Translate optional, described Kaomoji Search as inactive and omitted Can I Use. Commit `e5bf7104` aligned the descriptions, archive paths and checksums with the three bundled commands. The added test failed on the previous notice. All 21 focused packaging tests passed on the corrected source. A package containing the selected resources preserved all 54 files and 20,341,236 bytes, including 11 attribution files inside the three archives.
4. **Low · The packaged notice inventory included local paths.** The inventory exposed checkout paths for 46 upstream licenses. Commit `0499511a` changed `scripts/user-raycast-build.mjs` to use portable source labels. The [original comparison](../2026-12-21-raycast-portable-build/report.md) and both fresh stages confirmed the correction.

Commit `629012b0` also updated `.agents/references/tocklauncher.md` to distinguish the live Mac timing from the simulated menu measurement. The [live 64-item check](../2026-12-21-raycast-automatic-checks/report.md) remains an observation for its original build.

## Source Coverage

| Check | Passed |
| --- | ---: |
| Launcher and shared tests in 951 files | 7,217 |
| Mac tests with required fixtures, including eight nested cases | 46 |
| Isolated Linux guest without network or shared storage | 8 |
| Other source tests in 151 files | 821 |
| Four test files that depend on the checkout | 51 |
| **Total** | **8,143** |

There were no failures or cancellations in those test runs. Type checking and compilation passed. The [compatibility review](../2026-12-21-raycast-reconciliation/report.md) covers 37 groups and 131 clauses. All 217 referenced files match the reviewed revision. The current runs covered all 250 named cases in 135 files. Those passes, the 48 workflow tests and the focused tests above are counted only in their main batches.

### Scope and an Earlier Run Error

In my initial isolated run at `0106dc11`, I ran `tests/user-raycast-menu-build.test.ts` and `tests/trusted-raycast-native-effects.test.ts` before recognizing the tracker’s explicit hold. The configured speech case was excluded. That run ended and its private directory was removed. I added an exclusion check to the subsequent suite setup and kept both files out of the reported results. The separate display test `tests/tocktutor-graph-validation-contrast.test.ts` remained on hold. These three files account for the difference between 1,109 discovered files and 1,106 tested files.

Of the 47 conditional cases in the first launcher pass, the Mac and Linux runs covered 46. An earlier translation test with fixed text passed on `0499511a`. It is outside this total. Three other tests stayed skipped. Two need a dedicated TockCoder display connection and one needs a credentialed model run. No human check or provider approval was inferred from source tests.

## Build and Package Comparison

Two independent builds from `c94d30f9` used private copies of dependencies, pinned Node 24.20.0 and pnpm 11.20.0. Preparation fetched missing public metadata for dependencies in the lockfile. The stage commands ran with outbound network access blocked. Both quick refreshes kept the same results as both clean stages. The relocated copies ran DSH 0.1.2-rc.1 and js-yaml 4.3.2. All copies and temporary metadata were removed.

| Output Root | Entries | Changes Since the Clean Stages at `0499511a` |
| --- | ---: | --- |
| `dist` | 225 | `launcher.js` and its source map |
| `.stage/dsh-runtime` | 253,624 | `THIRD_PARTY_NOTICES.md` |
| `.stage/node-runtime` | 6,447 | None |
| **Total** | **260,296** | **Three files** |

The comparison covers relative paths, types, permission bits, file bytes and link targets. It excludes root directory metadata, dates, owners and extended attributes. As in the earlier check, 21 outputs differed between linked and copied dependency layouts. The reproducibility claim applies to the two clean builds with copied dependencies. The small notice package used the repository’s file rules and disabled lifecycle scripts. It did not install or sign Desktop.

## Long Sessions

Two single-worker runs used the sample command and a simulated document. Each cycle exercised both directions of Tab, dismissed the notification and tried three detached controls. The second run used the fix. These results measure callbacks and component behavior. Chromium provided the separate browser focus check.

| Source | Target Time | Cycles | Primary | Secondary | Focus Restored | Held Over 5 Seconds | Detached Clicks Ignored |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `0106dc11` | 4 h 22 min 30 s | 1,050 | 420 | 420 | 1,050 | 630 | 3,150 |
| `c94d30f9` | 2 h 40 min | 640 | 256 | 256 | 640 | 384 | 1,920 |

The test library retained parsed SVG documents after CSS selector queries. A separate 500-document example reproduced the retention with no launcher code. In two 200-cycle diagnostics, the default simulated document used about 137 MB after collection. A test-only substitution of both SVG selector lookups with tag lookups used about 69 MB. The application’s SVG validation stayed unchanged. In a separate Chromium run, all 16 samples from cycle 8 through 128 had four documents, 640 nodes and 195 listeners. These observations cover those sessions only.

In a separate extended Chromium run, the same worker handled 1,040 notifications, including 520 **Record Primary** and 520 **Record Secondary** actions. The driver pressed each action and dismissal key twice while the first reply was pending. All 4,160 activation attempts produced exactly 1,040 actions and 1,040 dismissals. The driver tabbed away during 520 actions and 520 dismissals. Every reply respected the current focus. All 130 samples taken every eight cycles had four documents, 165 attached elements, 640 nodes and 195 listeners. The browser reported no page errors, logged the existing warning about the `frame-ancestors` page metadata, and left no command worker running.

A separate light theme check paired different keys. In each of 352 cycles the driver pressed Space followed by Return for **Record Primary**, or Return followed by Space for **Record Secondary**. It reversed the pair for **Dismiss**. It sent the second key while the first reply was still pending. The 1,408 attempts produced 176 primary actions, 176 secondary actions and 352 dismissals. Each completed once, including when the driver moved focus away. The 44 samples taken every eight cycles matched the document, element, node and listener counts in the dark theme.

These runs check behavior over time. Their cycles are separate from the 8,143 source passes. The simulated document retained focus on disabled buttons even before the fix. Only the browser reproduced that aspect of the original defect.

## Release Status

Four of the [original 13 items](../2026-12-21-raycast-acceptance-review/report.md) are closed. Nine remain open, including one blocked investigation. The three additional issues tracked under `.7.31`, `.7.32` and `.7.33` are separate from that count.

The 13 items describe features. The [individual checklist](../2026-12-21-raycast-acceptance-review/review.json) describes observations. They have different totals. The verifier follows the earlier [automatic checks](../2026-12-21-raycast-automatic-checks/report.md), [Launcher Search](../2026-12-21-raycast-launcher-search/report.md) and [Mac Menu Actions](../2026-12-21-raycast-menu-keyboard/report.md) in order. It verifies the 12 completed observations, the 21 distinct search and menu images and the recorded cleanup. It preserves the limits of each original result.

Of the original 22 targeted observations, the other ten remain unverified. The operator skipped the last listening check, **Session Toast** (H08). No further VoiceOver sessions are scheduled. The three physical keyboard checks for notifications (H09–11) and six **Mac Command Shortcuts** checks (H12–17) are paused. The browser exercised the notification behavior without taking over the Mac keyboard or mouse. It cannot tell us what VoiceOver said.

The other 48 checks and reviews concern the release. They include 15 command cases, 27 installation records and six shared reviews. The missing original Linear cleanup record and the documented sign-in restriction are separate from those counts.

| Shared Review | What This Work Covers | What Still Limits Acceptance |
| --- | --- | --- |
| R01 · Source | 8,143 passed and type checking passed | Three test files on hold and the conditional cases described above |
| R02 · Build | Two matching Mac builds and stages | Results apply to this source and dependency layout |
| R03 · Desktop | Prior signed runs retain their own evidence | No new end-to-end Desktop run for this revision |
| R04 · Notices | Three bundled archives, shipped notices and the launcher reference | Final package and command coverage must agree with the release |
| R05 · Coverage | 37 groups, 131 clauses, three exclusions and 250 named results | Outstanding evidence remains attached to the relevant clauses |
| R06 · Decision | The current gate reports the gap in installation coverage | Final acceptance remains open |

At `ab082aba` only the screenshot report had changed since `c94d30f9`. Both catalog commands returned exit code 1 for the same reason. The 27 records across Mac, Windows and Linux belong to `a6326d27` and later runtime changes exist. The catalog, documentation and workflow structure passed their checks. No new installed or signed result was created.

## Verification Commands

The correction tests ran first against the earlier implementations. These are the focused commands, with the staged Node runtime on the path. Build and staging commands used disposable directories with prepared dependencies.

```sh
node --test tests/stage-dsh.test.ts
node --test --test-reporter=tap tests/user-raycast-build.test.ts
node --test --test-reporter=tap --test-name-pattern="ordinary builds" tests/trusted-raycast-build.test.ts
TRUSTED_RAYCAST_ARTIFACT_TAR="$PWD/plugins/trusted-raycast/vendor/google-translate.tar" node --test --test-reporter=tap --test-concurrency=1 tests/trusted-raycast-build.test.ts tests/trusted-raycast-package-contract.test.ts tests/trusted-raycast-can-i-use-artifact.test.mjs tests/trusted-raycast-can-i-use-assets.test.ts tests/trusted-raycast-can-i-use-package.test.ts tests/desktop-package-notices.test.ts tests/user-raycast-build.test.ts
node --test --test-reporter=tap tests/user-raycast-toast-expiry-renderer.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-toast-renderer.test.ts tests/user-raycast-form-navigation.test.ts tests/user-raycast-toast-dismiss-runtime.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/build.mjs
node scripts/build-dsh.mjs
node scripts/stage-dsh.mjs
node scripts/stage-dsh.mjs --quick
node --test --test-concurrency=2 --test-reporter=tap tests/launcher-installed.test.ts tests/installed-baseline-run.test.mjs tests/release-workflow.test.ts
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The last two commands are the expected release blockers. To verify the saved evidence offline from the repository root, run these checks.

```sh
python3 -IB .beads/reports/2026-12-21-raycast-notification-focus/verify.py
python3 -IB .beads/reports/2026-12-21-raycast-portable-build/verify.py
python3 -IB .beads/reports/2026-12-21-raycast-reconciliation/verify.py
python3 -IB .beads/reports/2026-12-21-raycast-mac-verification/verify.py
```

The verifiers check saved results and Git inputs. They do not rerun the source suites or regenerate the stages. The Mac verifier also accepts `--logs` followed by the original private verification directory. It checks the digests of all 886 command logs through the report cutoff, matches each process start with its exit and checks that all 117 temporary directories were removed. These counts include setup, failed reproduction attempts, the tests that exposed each bug and the expected release refusals. They are separate from the count of passing tests. Raw logs remain outside Git.
