# Command Metadata in the Installed Mac App

The signed launcher ran the original offline **Metadata Fixture** command twice in each of eight appearances. In all 16 runs, TockLauncher presented the numbered subtitle, delivered readiness, and received the successful completion from that same command session. The counter advanced from 1 through 16. Each private worker exited before the next invocation. [Events and counters](evidence/metadata-observations.json)

Built-In, Navy, Jade and Ember each passed in light and dark mode with the opposite system appearance emulated. The subtitle inherited its surrounding font and used the secondary label color in all eight screenshots. The lowest measured contrast was 4.83 to 1. [Appearance measurements](proof.json)

| Appearance | Subtitle Contrast | Screenshot |
| --- | --- | --- |
| Built-In Dark | 7.41 to 1 | [View](images/command-metadata-builtin-dark.png) |
| Built-In Light | 4.83 to 1 | [View](images/command-metadata-builtin-light.png) |
| Navy Dark | 7.88 to 1 | [View](images/command-metadata-navy-dark.png) |
| Navy Light | 7.23 to 1 | [View](images/command-metadata-navy-light.png) |
| Jade Dark | 7.13 to 1 | [View](images/command-metadata-jade-dark.png) |
| Jade Light | 7.43 to 1 | [View](images/command-metadata-jade-light.png) |
| Ember Dark | 7.37 to 1 | [View](images/command-metadata-ember-dark.png) |
| Ember Light | 8.14 to 1 | [View](images/command-metadata-ember-light.png) |

The first installed attempt completed four launches. Its screenshot recorder expected dark mode after the launcher switched to light. The corrected recorder checks the named skin and mode for each image. [First attempt](evidence/first-attempt-observations.json) · [Cleanup](evidence/first-attempt-cleanup.json)

The launcher stayed unfocused and quit normally. All 444 observed processes exited. Cleanup removed the app and its private profile. The earlier preview reached its first successful run before the display sandbox refused its process check. Its original failure remains recorded in ba7aae5f. This installed run covers the metadata sequence in the shared release-testing item. [Installed session](evidence/signed-session.json) · [Cleanup](evidence/cleanup.json)
