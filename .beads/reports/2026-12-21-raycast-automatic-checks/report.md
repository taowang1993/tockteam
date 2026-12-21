# TockLauncher Automatic Checks

December 21, 2026 · macOS arm64 · Tested revision `9ea90fca`

**Five of five targeted checks passed.** The remaining targeted count fell from 22 to 17. All 17 involve physical keys or spoken feedback. The broader release review remains open.

[Review 42 Screenshots](review.html) · [Measurements and Check IDs](results.json) · [Offline Verifier](verify.py)

## Confirmed Findings

These five checks confirmed zero new product defects. The startup timeout described under A02 remains an observation from the test setup. Cold startup needs separate evidence.

## A01 · Saved Menu Performance

The Mac restored all 64 buttons in each of three trials. Median restore time was 1.30 seconds and the median longest pause was 93.608 ms. All 64 button descriptions matched the saved reference, each closed exactly once and the app quit normally. No command ran. The three signed app launches ran on the extended iPad display with no focused app window.

| Run | Total Restore | Longest Pause | Final Validation | Button Publication |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1,328.318 ms | 99.490 ms | 243.758 ms | 385.083 ms |
| 2 | 1,299.836 ms | 93.608 ms | 283.599 ms | 395.748 ms |
| 3 | 1,113.182 ms | 93.495 ms | 250.355 ms | 380.802 ms |

The [original benchmark](../../../scripts/user-raycast-roster-benchmark.mjs) measures elapsed time around the restore call. It measures the longest interval between callbacks scheduled with `setImmediate` from just before that call through the next turn after it resolves. Setup and teardown are outside those intervals. The signed app ran the same timing code with the current [menu restoration logic](../../../src/user-raycast-desktop-menus.ts), the packaged native bridge and eight groups of eight for both discovery and final validation. Each fixture had 64 keyed installations, one legacy installation and 3,292,041,188 bytes.

The [October measurement](../2026-10-30-raycast-menu-snapshot-progress/proof.json) used simulated buttons. The 735.324 ms figure was its worst pause. In a repeat of that benchmark, the worst pause was 680.482 ms. The median total increased from 1,539.728 to 1,565.265 ms. Three trials provide a comparison for this fixture and do not establish a general speedup. The live Mac used real AppKit buttons, so its largest pause of 99.490 ms belongs in a separate comparison. These timings do not measure app startup or physical keyboard response.

## A02 · Open a File With Its Default App

**The expected viewer received the file once.** A view command called `getDefaultApplication(sample)`, then `open(sample)` with no viewer argument. The test confirmed macOS still resolved the file to the same app just before dispatch. The viewer checked the exact path and bytes and displayed the sentence from the document. A second delivery would have failed the check. The check verified the process ID and file hash afterward.

The viewer registered only a unique temporary document type. macOS recognized the type but could not resolve the viewer from the temporary directory in setup tests. The final run put that viewer in the user’s Applications folder just for this check. No default app setting for an existing file type changed. The test unregistered and removed the viewer. An early setup run required a separate cleanup step after the unregister command. The path was checked for ownership and open files before removal.

### Startup Observation

A preliminary viewer stopped before opening the sample because it could not verify its display. The replacement checked the display ID and bounds. On the next attempt the extension exceeded its 15-second startup limit before any file dispatch. On the successful copy, running the packaged `node --version` first took about 21 seconds. The command worker then started in about 215 ms with the original timeout. This is evidence for file routing after startup. The source of the delay on a cold launch and whether it affects a normal installation remain unverified.

## A03 · Foreground Apps and Cancellation

**The original view remembered Viewer A, while the menu followed Viewer B.** The test captured A, started view and menu commands, then put B in front. Both public `getFrontmostApplication()` calls returned the expected app. After capturing B, a new view saw B and the original view continued to report A.

The test then canceled a running lookup and made a second running lookup obsolete. In each case it confirmed a native helper was active, the request was rejected and the helper process exited. The next menu lookup returned B. After A returned to the front, the menu returned A.

An earlier test timed out while giving focus back to A. The final run used an explicit handoff between the two sample apps and verified the foreground process before each observation. Neither lookup opened a document. Both viewers shut down normally.

### Scope of the App Checks

Both checks used sample extensions calling the public SDK. The test loaded the [command manager](../../../src/user-raycast-manager.ts), [application reader](../../../src/user-raycast-applications.ts) and [file opening function](../../../src/user-raycast-open.ts) at the tested revision. The Node runtime, SDK worker and signed native helper came from the temporary package. Each lookup had to match the expected bundle identifier and application path. The [viewer captures](review.html#test-viewers) show the contents of the two test windows. The gallery places a dark background behind their transparent pixels. The recorded lookups, deliveries and process checks establish what happened behind them.

The test sent action events to the command manager directly. A separate Electron 42.3.0 process, matching the build, called `shell.openPath` for the single verified sample. This limited the test to these integrations and left the [Desktop host](../../../src/main.ts) and its restrictions on operating system actions unchanged. Launcher window routing and the coordinated installed tests remain outside this result.

## A04 and A05 · Image Sources, Masks, and Appearance

The three installed scenarios produced 37 screenshots at 1512 × 949 CSS pixels and 2× scale. The app used its built-in dark and light themes without an active skin. All three installations passed signature checks before and after use.

- [Image Sources](review.html#image-sources) covers a bundled PNG, inline data, a URL served locally, paired light and dark sources, missing variants, tint, circles, and rounded corners. The launcher displayed the expected fallback colors. The check sampled the middle and clipped corners of masked images.
- [Raster Images](review.html#raster-images) covers JPEG, GIF, and WebP with circular masks and a changing tint in the grid, list actions, detail metadata, and form picker. An SVG action and the two clipboard action icons were also rendered. The test invoked the WebP action once per launch and left the clipboard alone.
- [Finder Icons](review.html#finder-icons) covers ten placements per theme. The check compared each visible icon with a capture that hid that icon. All ten changed in both themes. A second command from the same extension lacked access to native artwork and displayed its approved fallback. No external requests were observed in that scenario.

For the first two groups the test started in dark mode, relaunched in light mode, then switched to dark and back while each view was open. The same extension process stayed active during each switch. All 59 sampled pixels across the eight dark switch captures exactly matched the corresponding fresh dark launches. The comparison covers only the sampled locations.

The first PNG run completed eight original scenes and the app shut down normally. An additional count assertion in the test wrapper expected ten screenshots. The rerun verified the eight specified scenes plus four in-place switches. Only the final run is included in the gallery.

## What Remains

The [December 21 acceptance review](../2026-12-21-raycast-acceptance-review/report.md) listed 22 targeted checks. Removing A01 through A05 from its [inventory](../2026-12-21-raycast-acceptance-review/review.json) leaves **17 physical checks** in four sessions. Eleven can proceed with the operator. The last six depend on the designated display tool.

| Session | Checks | What the Operator Does |
| --- | ---: | --- |
| Launcher Search | 2 | Compose and convert Japanese in the main search field. Listen for **Packaged Fallback View** after pressing ↓. |
| Mac Menu Actions | 5 | Try the four physical shortcuts and listen to VoiceOver read the refreshed menu and nested items. |
| Session Toast | 4 | Listen for the announcement and use the keyboard for **Record Primary**, **Record Secondary** and **Dismiss**. |
| Mac Command Shortcuts | 6 | Once the display tool is available, check conflicts, passphrase clearing, silent taps, menu ownership, the failure banner and focus after the warning. |

The **48 release checks and reviews** cover 15 command cases, 27 installation records across macOS, Windows and Linux, and six final checks. Combined with the 17 above, that leaves **65 checks and reviews**. Two dependencies are separate. The Linear investigation needs its original diagnostics. A new provider sign-in would require separate consent. The existing limit on the compatibility claim remains in place.

**Eleven of the original 13 tracker items remain open.** The five results apply directly to three issues. Mac Command Shortcuts also shares the timing result and still needs H12–17. Mac menus still need H03–07. File and application actions require the coordinated installed tests. Coverage and ownership still require R05, which reconciles all 37 groups and 131 clauses with the three agreed exclusions. No physical or release check received credit from this run.

## How to Verify the Results

The [measurements](results.json) include the tested revision, input and output hashes, exact focused test command and files, per-trial timings, per-view samples, app observations, cleanup records and remaining check IDs. The signed build used local ad hoc signing for macOS on Apple silicon. The type check passed and all 466 focused tests passed in 47 files.

An initial comparison to an older build used directories at different depths. Two fresh builds of the tested revision at equal depth matched on all 208 output hashes. Compared with revision `6428c4e0` at the same depth, five files differed, covering the launcher, desktop host, their source maps and the native menu bridge. This comparison covers compiled files before packaging. It does not establish a byte-for-byte reproducible signed release. Each live scenario used a fresh copy with private application data. The runner verified the package before use, verified successful copies again after use, and checked that the temporary paths were idle before removal. It removed the original builds, temporary installations, sample files, viewers and profiles and checked that the existing URL handlers were unchanged.

These commands show the type check, build and comparison benchmark used in isolated source directories. The benchmark needs several gigabytes of temporary space. The last command alone verifies the saved records, counts and all image bytes offline from the repository root. It does not launch an app or repeat a live test.

```sh
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/build.mjs
.stage/node-runtime/bin/node --experimental-strip-types scripts/user-raycast-roster-benchmark.mjs --max-capacity-saved-menus
python3 -IB .beads/reports/2026-12-21-raycast-automatic-checks/verify.py
```
