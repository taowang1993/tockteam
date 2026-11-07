# Signed Launcher No-View Fallback and Automatic Refresh

The signed arm64 app at product revision `9c38d063` ran one private Launcher session. The first-party fallback received the exact Unicode search text, including leading and trailing spaces, and the separately entered argument. It returned to Launcher search without opening an extension view. The search and argument stayed out of Launcher history and the checked settings and index files. The fallback fixture declared no refresh interval.

The second fixture declared a one-minute interval. It started automatically 60.793 seconds after choosing **On** in **Background Refresh**, with `launchType: background` and empty arguments. It completed successfully while Launcher search kept focus. **Last Refresh** matched the recorded run, and choosing **Off** retained it.

| Capture | Observed Content |
| --- | --- |
| [Fallback Form](captures/packaged-no-view-fallback.png) | Exact first-party search fixture, separate **Proof Note** and **Use Search Text** |
| [Automatic Refresh](captures/packaged-no-view-automatic-refresh.png) | Scrolled **Background Refresh** settings showing **On**, a one-minute interval and the recorded **Last Refresh** |

Both original 3024 × 1898 dark captures were visually inspected. The two distinct child identities appear in both process records and retired. The app and worker exited normally. Focus checkpoints report zero focused native windows. Launcher errors, failed requests, protected file changes and remaining owned processes were empty. The signed bundle, ASAR and native payload matched their pinned hashes. The profile retained a handled Desktop IPC diagnostic also recorded in the earlier view fallback run.

The harness suite passed 51 tests. The command-link Main, queue and first-party child suites passed 33 tests after updating their fake dialog and menu bindings. TypeScript passed. The signed build declares TockTeam and TockTutor URL schemes. Its authenticated private-launch guard suppresses command-link dispatch and OS protocol registration, so signed cold-link dispatch and macOS URL delivery remain open.

The refresh sample covers one successful automatic firing and a subsequent explicit Off. Wider scheduling, installed and human acceptance remain open.
