# Command-Link Readiness on Signed 29422c83

The closed-app and running-app file checks passed with the current signed package. Six launcher, Main and worker files, bundled Node, and both URL scheme declarations matched the previous package. The current run compared both default handler records before and after the file checks.

The first preflight stopped because its copy of the earlier worker receipt was missing. The receipt matched its original digest and the retry passed. All 11 focused checks passed. The running-app entry refused a missing closed-app result, and the new kit refused the previous pair digest. All 21 observed processes from the first attempt and 38 from the retry retired. Both private temporary directories were removed.

The running-app test can resume from a verified closed-app delivery and cleanup, with a fresh approval and matching handler baseline. Both actual macOS deliveries and the live handler comparison remain open. [File Evidence](proof.json)
