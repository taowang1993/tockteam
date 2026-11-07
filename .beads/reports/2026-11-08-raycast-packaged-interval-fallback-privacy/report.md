# Signed Launcher Interval Fallback Privacy

**Use Search Text** now runs a no-view fallback once without saving the query or entered arguments for automatic refresh. Before the fix, a first-party interval command created an enabled refresh record containing both inputs. The regression through actual Main bindings and real first-party children passed after `c8fa6b2f`. It verified both an absent record and a previously configured record. Previously written records have no source marker, so the fix applies to future launches.

The fresh signed arm64 package at source checkpoint `9006454e` passed the same case in the Launcher. The fallback declared a one-minute interval and received the exact Unicode search text and separate argument. It completed without an extension view. Settings still showed **Off Until the First Run** and **Last Refresh: Never** for the fallback. No refresh record was created for it, and both inputs stayed out of Launcher history and the checked settings and index files.

The independently enabled command refreshed automatically 60.913 seconds after **On**, with background mode and empty arguments. Launcher retained its search focus. **Last Refresh** matched the recorded run, and **Off** retained that date.

| Capture | Observed Content |
| --- | --- |
| [Fallback Form](captures/packaged-no-view-fallback.png) | Separate search text and **Proof Note** |
| [Background Refresh](captures/packaged-no-view-automatic-refresh.png) | Fallback stayed **Off Until the First Run** and the independently scheduled command showed **On** and **Last Refresh** |

Both original dark 3024 × 1898 captures were inspected. Both child identities were observed by the app and supervisor and retired. App and worker exited with code 0. Native focus checkpoints reported zero focused windows. Launcher errors, failed requests, protected-file changes and remaining owned processes were empty. The app recorded the previously observed handled Desktop IPC diagnostic.

The new Main bundle and source map replaced two of 216 app inputs. The offline builder verified all 216 before and after packaging. Static inspection verified the expected 152 archive files and five extra resources, the arm64 executable, the ASAR integrity header, license and notices, and the exact native addon. The private app passed deep strict ad-hoc signature verification and content seal checks. The normal Mac installation and OS protocol registration remain separate acceptance steps.

28 focused regressions and 84 combined harness and command-link checks passed. TypeScript passed. The prior signed check used a fallback without an interval. The new run specifically covers the persistence bug and one successful automatic firing. Packaged cold-link delivery and wider installed, native, provider and human acceptance remain open.
