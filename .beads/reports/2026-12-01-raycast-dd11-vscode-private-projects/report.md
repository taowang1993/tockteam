# VS Code Recent Projects on the Signed DD11 Build

The controlled check ran the reviewed Visual Studio Code Recent Projects command with the signed SDK worker, the packaged Main lookup callback and the native application metadata helper. The two visits used private project history and an owned fixture app.

- Guarded first use rendered Fixture Project and showed **Application lookup is no longer current**. It made zero native application reads. This reproduces the warning in the 15-scenario installed matrix.
- The ordinary session returned the fixture app metadata in one native read and rendered Fixture Project without the warning. Its Copy Path action delivered the expected fixture path to the test callback.
- After the simulated owning window closed, the same lookup was refused before a second native read.
- All 5 observed processes retired. The worker workspace and temporary process directory were removed.

This evidence covers the tested paths of clauses 82, 83 and 127. Opening an actual editor, using the system clipboard and acceptance of the normal release remain open.

See [proof.json](proof.json) and [the controlled worker result](evidence/result.json).
