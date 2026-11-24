# Opening the Installed Selection and Paste Test

The original recorder stopped before it could find the TockLauncher window. Playwright returned its page list immediately, and the recorder called the Promise method `.catch()` on that array. The error reproduced with a real Playwright page list.

The corrected recorder waits for the exact file URL inside the prepared app. Before pressing Return it checks the displayed command title, installation ID and source. It recognizes the ordinary **Open Command** dialog and waits for the extension’s List. Ten focused tests passed. [Driver](evidence/open-external-command.mjs) · [Tests](evidence/open-external-command.test.mjs) · [Results](evidence/driver-tests.tap)

Two headless Chromium sessions loaded the unchanged HTML, JavaScript and CSS from signed build `3aa09d77`. The direct route used the renderer’s Return handler. The review case supplied the review event through a controlled bridge. Both runs displayed **External Selection Ready**, accepted one command open and invoked zero List actions. Both private profiles were removed and all 10 observed processes exited. [Browser observations](proof.json)

The separate installed selection and paste run still needs authorization to bring the test apps forward and replace the clipboard. Its signed app and both test receivers passed their file checks.
