# Three Bundled Raycast Commands on the Signed Mac Release

Google Translate, Kaomoji Search, and Can I Use passed in a disposable installation of TockLauncher 0.1.14 for Mac arm64, signed from `39ccba43`. The installation ran twice and started eight extension workers. Both app sessions exited normally. Their start and finish checks recorded zero focused windows. [Run results](proof.json)

| Command | What the Installed App Did |
| --- | --- |
| Google Translate | Saved Auto-Detect to French and retained it after restart. The search field stayed empty throughout this test. [Screenshot](captures/packaged-bundled-google-translate.png) |
| Kaomoji Search | Found Upside Down Lenny, showed the expected clipboard refusal, and retained its disabled state after restart. [Screenshot](captures/packaged-bundled-kaomoji.png) |
| Can I Use | Displayed 14 browser rows for Node.textContent, preserved the search when navigating back, retained preferences after restart, and showed the expected browser-opening refusal. [Screenshot](captures/packaged-bundled-can-i-use.png) |

The original test harness rejected the new archive. Commit `d9a50491` added its reviewed archive and worker hashes. The original and current packages contain identical upstream extension archives. Each generated worker differs only in TockLauncher’s Form and submenu adapter. Both compiled safeguards matched the previous signed build byte for byte. The verifier rejected both mismatched package and worker combinations and an unknown archive. Three focused tests and TypeScript passed. [Package comparison](evidence/package-comparison.json)

The app removed its temporary installation and backups. Its isolated profile retained 1,376 entries across removal. The run tracked 139 processes and verified 17,840 protected files. All three screenshots use an emulated 1512 × 949 viewport at 2× in the default dark appearance. The original run recorded zero renderer errors and zero failed requests. Main also logged one “Desktop IPC sender is unavailable” message for `desktop:tocktutor-dispatch-next` in each session. Both sessions completed the bundled command checks.

All eight workers had full command lines when observed. The final process sample abbreviated the first Kaomoji worker to `(node)`. Its process ID, parent, group, and start time matched the live observation. The other seven final samples matched the complete command line.

These results cover the three bundled commands. Twelve commands from nine approved external builds last ran together on `f25c66a9`. Physical keyboard and VoiceOver, default-browser delivery, and a live translation remain outside this run. [Previous installed command matrix](../launcher-current-f25-installed-matrix/report.md)
