# Automatic Dark Artwork in the Signed Mac App

Two clean builds at 30833faa matched across 208 outputs. TypeScript and the earlier 200 focused cases passed. The bundled worker checks passed 18 cases, with one opt-in skipped. The three workers were rebuilt against their original extension archives, and the matching build manifests passed readback.

The ad hoc Mac signature passed strict verification. All 3,896 archive members passed readback, with 13 shipped files updated. The package retains the earlier notice and stage payloads. The first build comparison missed the three worker manifests, and an early package check expected the source-only Main source map. The corrected checks passed. [Verification](proof.json)

The inactive 750 × 475 Launcher window used its production renderer, preload and extension worker. In light, dark and light again, the automatic icon used the dark sibling only in dark mode. The explicit icon used its declared source throughout. Both selected tags and both option rows rendered the expected artwork while the picker retained focus and selection. The dark capture uses an emulated 1512 × 949 viewport at 2×. [Screenshot](evidence/dark-asset-dark.png)

The Mac app quit normally. All 188 observed processes stopped, both disposable copies and the test profile were removed, and both default link handlers matched. The canonical test candidate is retained. Physical keyboard, native accessibility, wider artwork coverage and the coordinated release remain open.
