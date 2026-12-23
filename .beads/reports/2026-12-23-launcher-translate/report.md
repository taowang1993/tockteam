# Google Translate in the Signed Mac Launcher

[Corrected Form](translate-add-french.png) · [Translation Result](translate-sample.png) · [Verification Data](checks.json)

**The corrected Google Translate archive passed the signed Mac check.** On [4b9bc4f5](https://github.com/taowang1993/tockteam/commit/4b9bc4f58f179d5339684605f5b8192017b91c5d), the launcher saved French as the only target in a new language set. After restart the set was still available. The test selected it and sent the fixed project sample `TockTeam compatibility tracer: hello world`. The app showed “Traceur de compatibilité TockTeam : bonjour tout le monde” with **English -> French**. A separate check used the packaged Node executable, the unpacked archive and a Chinese target. It also verified that closing the owner ended its access.

## Findings

**Three confirmed UI defects were fixed.** The first signed run at [54539a6f](https://github.com/taowang1993/tockteam/commit/54539a6f7930178be0b2f513ed1db823e1ec7ced) exposed them. Each regression test failed before the corresponding change and passed afterward.

1. **Medium · Incorrect unused target.** The [original form](before-translate-add-french.png) showed two rows named **Target Language 1**. The unused one displayed Abkhaz even though saving added only French. [The compatibility layer](../../../src/trusted-raycast-compat-api.ts#L573) now preserves an explicit blank value and corrects the extra row’s numbering for the bundled Google Translate command. The [signed result](translate-add-french.png) and the [test using the reviewed archive](../../../tests/trusted-raycast-native-effects.test.ts#L372) confirmed **Target Language 1** was French and **Target Language 2** was empty.
2. **Low · Clipped controls.** The three dropdowns extended past the right edge. [The form](../../../src/trusted-raycast-renderer.ts#L496) now includes its padding in its width. On the signed app, all three controls ended 16 CSS pixels from the right edge, matching the button’s left inset. The panel had zero horizontal overflow.
3. **Low · Extra punctuation.** The [old confirmation](before-packaged-bundled-google-translate.png) inserted a colon after an exclamation mark. [The renderer](../../../src/trusted-raycast-renderer.ts#L630) now respects a title’s existing punctuation. The [new confirmation](packaged-bundled-google-translate.png) reads “Language set was saved! Auto-Detect -> French”. [Renderer tests](../../../tests/trusted-raycast-renderer.test.ts#L533) also cover plain titles, missing detail text and errors.

## Signed App Checks

Both local builds used ad hoc Mac signatures. Each passed strict signature checks, reproduced all 208 build outputs on a second build, and matched the 150 files selected for packaging. All 66 assets and the notices passed. The bundled archive’s SHA-256 was `5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54`. All 696 listed files matched. The UI fixes left the archive unchanged.

| Case | Verified Behavior | Screenshots |
| --- | --- | --- |
| C02 · Google Translate | Created one set, reopened it, verified persistence and translated after selecting French | [First Open](translate-first.png) · [Form](translate-add-french.png) · [Saved](packaged-bundled-google-translate.png) · [Reopened](translate-warm.png) · [After Restart](translate-restarted.png) · [Result](translate-sample.png) |
| C01 · Can I Use | Displayed 14 browser rows, preserved the search on return and blocked external navigation | [Details](packaged-bundled-can-i-use.png) |
| C03 · Kaomoji Search | Returned the expected result and blocked a clipboard write | [Result and Refusal](packaged-bundled-kaomoji.png) |

Playwright captured the launcher on the extended display at 1512 × 949 CSS pixels and 2× scale in the built-in dark theme without a skin. Each build used a temporary installation and profile. Both launches per build reported no focused windows at the startup and final checks. The test processes exited and the temporary installations, profiles and build directories were removed.

## Automated Checks

- The focused run passed 55 tests. The optional live audio test was skipped. The local Mac root suite passed 7,906 tests across 1,088 files and skipped 48. These runs overlap.
- [CI](https://github.com/taowang1993/tockteam/actions/runs/51311017997) passed all six jobs for `4b9bc4f5`. The local TypeScript check and build passed.

## Installation Check Blocker

The separate [installation run](https://github.com/taowang1993/tockteam/actions/runs/51318868214) refreshed **0 of 27 records** for `4b9bc4f5`. [macOS](https://github.com/taowang1993/tockteam/actions/runs/51318868214/job/158536651480), [Windows](https://github.com/taowang1993/tockteam/actions/runs/51318868214/job/158536650851) and [Linux](https://github.com/taowang1993/tockteam/actions/runs/51318868214/job/158536651453) all stopped at **Check out repository**. GitHub returned “Repository not found” for `ccch1mneyyy/dsh-TUI`. None of the three installation tests started. The macOS upload step also failed because there was no report to upload.

The [existing records](https://github.com/taowang1993/tockteam/actions/runs/51225434970) cover 12 macOS, seven Windows and eight Linux checks on `c993cc9a`. Both catalog audits rejected those records for the later changes to `src/trusted-raycast-compat-api.ts` and `src/trusted-raycast-renderer.ts`. The records were left intact. The installation checks need a fresh run once checkout is available.

## Limits

The [earlier compatibility decision](../2026-12-23-launcher-acceptance/report.md) recorded an older bundled Google Translate archive for C02. This run supplies the missing signed evidence for C02. C05 and C11 refer to a separately reviewed package. The remaining command, provider and physical keyboard checks retain their previous scope. Release approval remains withheld.

There were no page or console errors during use. Each local session logged one `net::ERR_INCOMPLETE_CHUNKED_ENCODING` message during shutdown. The [installed test](../../../scripts/launcher-installed-smoke.mjs#L61) allows this specific message only after shutdown starts. The connection that produced it was not identified.

## Rechecking the Evidence

Use the project’s Node runtime from the repository root with the test dependencies installed. The first command runs the focused tests. The second command verifies the saved screenshots, package files and historical installation baseline offline. The final two commands audit the current checkout. At the time of this report both returned exit code 1 because the installation evidence predates the fix.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=1 tests/trusted-raycast-native-effects.test.ts tests/trusted-raycast-renderer.test.ts tests/trusted-raycast-can-i-use-preference-form.test.ts tests/trusted-raycast-artifact-compatibility.test.ts tests/trusted-raycast-paste-compat.test.ts
python3 -IB .beads/reports/2026-12-23-launcher-translate/verify.py
.stage/node-runtime/bin/node scripts/ueli/installed-evidence.mjs
.stage/node-runtime/bin/node scripts/ueli/installed-evidence.mjs --release
```
